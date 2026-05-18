import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { KafkaProducerService } from '../common/kafka/kafka-producer.service';
import { Member, MemberDocument } from '../members/schemas/member.schema';
import { Stock, StockDocument } from '../stocks/schemas/stock.schema';
import { OrderStatus, OrderType, TransactionStatus, TransactionType } from '../types';
import { fromCents, multiplyPriceByShares, normalizePagination, toCents } from '../util';
import { Transaction, TransactionDocument } from '../wallet/schemas/transaction.schema';
import { BuyOrderDto, SellOrderDto } from './dto/order.dto';
import { Order, OrderDocument } from './schemas/order.schema';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

export interface PortfolioPosition {
  stockId: Types.ObjectId;
  ticker: string;
  companyName: string;
  sector: string;
  totalShares: number;
  totalCostCents: number;
  avgBuyPrice: number;
  currentPrice: number;
  currentValue: number;
  profitLoss: number;
}

export interface PortfolioSummary {
  walletBalance: number;
  portfolioValue: number;
  totalValue: number;
  positions: PortfolioPosition[];
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly pendingPortfolioUpdates = new Map<string, NodeJS.Timeout>();

  constructor(
    @InjectConnection() private connection: Connection,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    @InjectModel(Stock.name) private stockModel: Model<StockDocument>,
    @InjectModel(Transaction.name) private txModel: Model<TransactionDocument>,
    private notifications: KafkaProducerService,
  ) {}

  private getMemberBalanceCents(member: MemberDocument): number {
    return typeof member.walletBalanceCents === 'number'
      ? member.walletBalanceCents
      : toCents(member.walletBalance ?? 0);
  }

  private async syncMemberBalanceCents(
    member: MemberDocument,
    session?: ClientSession,
  ): Promise<number> {
    const walletBalanceCents = this.getMemberBalanceCents(member);

    if (member.walletBalanceCents !== walletBalanceCents) {
      await this.memberModel.updateOne(
        { _id: member._id },
        {
          walletBalanceCents,
          walletBalance: fromCents(walletBalanceCents),
        },
        { session },
      );
    }

    return walletBalanceCents;
  }

  async buy(memberId: string, dto: BuyOrderDto) {
    let memberEmail = '';
    let executedTicker = '';
    let totalAmountCents = 0;
    let pricePerShareCents = 0;
    let order: OrderDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const stock = await this.stockModel.findById(dto.stockId).session(session);
        if (!stock) throw new NotFoundException('Stock not found');
        if (!stock.isListed) throw new BadRequestException('Stock is not available for purchase');

        executedTicker = stock.ticker;
        pricePerShareCents = toCents(stock.currentPrice);
        totalAmountCents = multiplyPriceByShares(stock.currentPrice, dto.shares);

        const member = await this.memberModel.findById(memberId).session(session);
        if (!member) throw new NotFoundException('Member not found');
        memberEmail = member.email;

        await this.syncMemberBalanceCents(member, session);

        const updatedMember = await this.memberModel.findOneAndUpdate(
          {
            _id: member._id,
            walletBalanceCents: { $gte: totalAmountCents },
          },
          { $inc: { walletBalanceCents: -totalAmountCents } },
          { returnDocument: 'after', session },
        );

        if (!updatedMember) {
          throw new BadRequestException(
            `Insufficient balance. Required: $${fromCents(totalAmountCents).toFixed(2)}`,
          );
        }

        await this.memberModel.updateOne(
          { _id: updatedMember._id },
          { walletBalance: fromCents(this.getMemberBalanceCents(updatedMember)) },
          { session },
        );

        [order] = await this.orderModel.create(
          [
            {
              memberId: new Types.ObjectId(memberId),
              stockId: new Types.ObjectId(dto.stockId),
              type: OrderType.BUY,
              status: OrderStatus.OPEN,
              shares: dto.shares,
              remainingShares: dto.shares,
              pricePerShare: fromCents(pricePerShareCents),
              pricePerShareCents,
              totalAmount: fromCents(totalAmountCents),
              totalAmountCents,
            },
          ],
          { session },
        );

        await this.txModel.create(
          [
            {
              memberId: new Types.ObjectId(memberId),
              type: TransactionType.BUY,
              status: TransactionStatus.COMPLETED,
              amount: fromCents(totalAmountCents),
              amountCents: totalAmountCents,
              orderId: order._id,
              note: `Bought ${dto.shares} shares of ${executedTicker}`,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (!order) {
      throw new BadRequestException('Buy order was not completed');
    }

    await this.notifications.sendTradeConfirmation({
      email: memberEmail,
      type: 'buy',
      ticker: executedTicker,
      shares: dto.shares,
      totalAmount: fromCents(totalAmountCents),
    });
    this.schedulePortfolioUpdated(memberId);

    return order;
  }

  async sell(memberId: string, dto: SellOrderDto) {
    let memberEmail = '';
    let executedTicker = '';
    let pricePerShareCents = 0;
    let totalProceedsCents = 0;
    let totalCostBasisCents = 0;
    let order: OrderDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const member = await this.memberModel.findById(memberId).session(session);
        const stock = await this.stockModel.findById(dto.stockId).session(session);

        if (!member) throw new NotFoundException('Member not found');
        if (!stock) throw new NotFoundException('Stock not found');

        memberEmail = member.email;
        executedTicker = stock.ticker;
        pricePerShareCents = toCents(stock.currentPrice);

        let transactionCostBasisCents = 0;
        const openBuyOrders = await this.orderModel
          .find({
            memberId: new Types.ObjectId(memberId),
            stockId: new Types.ObjectId(dto.stockId),
            type: OrderType.BUY,
            status: OrderStatus.OPEN,
          })
          .sort({ createdAt: 1 })
          .session(session);

        const totalSharesHeld = openBuyOrders.reduce(
          (sum, buyOrder) => sum + (buyOrder.remainingShares ?? buyOrder.shares),
          0,
        );

        if (totalSharesHeld < dto.shares) {
          throw new BadRequestException(
            `Insufficient shares. Held: ${totalSharesHeld}, Requested: ${dto.shares}`,
          );
        }

        let sharesToSell = dto.shares;

        for (const buyOrder of openBuyOrders) {
          if (sharesToSell <= 0) break;

          const availableShares = buyOrder.remainingShares ?? buyOrder.shares;
          const consumedShares = Math.min(availableShares, sharesToSell);
          const remainingShares = availableShares - consumedShares;
          const buyPriceCents = buyOrder.pricePerShareCents || toCents(buyOrder.pricePerShare);
          transactionCostBasisCents += buyPriceCents * consumedShares;

          await this.orderModel.updateOne(
            { _id: buyOrder._id },
            {
              remainingShares,
              status: remainingShares === 0 ? OrderStatus.CLOSED : OrderStatus.OPEN,
            },
            { session },
          );

          sharesToSell -= consumedShares;
        }

        totalProceedsCents = pricePerShareCents * dto.shares;
        const profitLossCents = totalProceedsCents - transactionCostBasisCents;
        const avgBuyPriceCents = Math.round(transactionCostBasisCents / dto.shares);

        await this.syncMemberBalanceCents(member, session);
        const updatedMember = await this.memberModel.findByIdAndUpdate(
          memberId,
          { $inc: { walletBalanceCents: totalProceedsCents } },
          { returnDocument: 'after', session },
        );
        if (!updatedMember) throw new NotFoundException('Member not found');

        await this.memberModel.updateOne(
          { _id: updatedMember._id },
          { walletBalance: fromCents(this.getMemberBalanceCents(updatedMember)) },
          { session },
        );

        [order] = await this.orderModel.create(
          [
            {
              memberId: new Types.ObjectId(memberId),
              stockId: new Types.ObjectId(dto.stockId),
              type: OrderType.SELL,
              status: OrderStatus.CLOSED,
              shares: dto.shares,
              remainingShares: 0,
              pricePerShare: fromCents(pricePerShareCents),
              pricePerShareCents,
              totalAmount: fromCents(totalProceedsCents),
              totalAmountCents: totalProceedsCents,
              profitLoss: fromCents(profitLossCents),
              profitLossCents,
              avgBuyPrice: fromCents(avgBuyPriceCents),
              avgBuyPriceCents,
            },
          ],
          { session },
        );
        totalCostBasisCents = transactionCostBasisCents;

        await this.txModel.create(
          [
            {
              memberId: new Types.ObjectId(memberId),
              type: TransactionType.SELL,
              status: TransactionStatus.COMPLETED,
              amount: fromCents(totalProceedsCents),
              amountCents: totalProceedsCents,
              orderId: order._id,
              note: `Sold ${dto.shares} shares of ${executedTicker}`,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (!order) {
      throw new BadRequestException('Sell order was not completed');
    }

    await this.notifications.sendTradeConfirmation({
      email: memberEmail,
      type: 'sell',
      ticker: executedTicker,
      shares: dto.shares,
      totalAmount: fromCents(totalProceedsCents),
    });
    this.schedulePortfolioUpdated(memberId);

    return { order, profitLoss: fromCents(totalProceedsCents - totalCostBasisCents) };
  }

  async getPortfolio(memberId: string): Promise<PortfolioSummary> {
    const positions = await this.orderModel.aggregate<PortfolioPosition>([
      {
        $match: {
          memberId: new Types.ObjectId(memberId),
          type: OrderType.BUY,
          status: OrderStatus.OPEN,
        },
      },
      {
        $addFields: {
          openShares: { $ifNull: ['$remainingShares', '$shares'] },
        },
      },
      {
        $match: {
          openShares: { $gt: 0 },
        },
      },
      {
        $group: {
          _id: '$stockId',
          totalShares: { $sum: '$openShares' },
          totalCostCents: {
            $sum: {
              $multiply: [
                {
                  $ifNull: [
                    '$pricePerShareCents',
                    { $round: [{ $multiply: ['$pricePerShare', 100] }, 0] },
                  ],
                },
                '$openShares',
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'stocks',
          localField: '_id',
          foreignField: '_id',
          as: 'stock',
        },
      },
      { $unwind: '$stock' },
      {
        $project: {
          _id: 0,
          stockId: '$_id',
          ticker: '$stock.ticker',
          companyName: '$stock.companyName',
          sector: '$stock.sector',
          totalShares: 1,
          totalCostCents: 1,
          avgBuyPrice: {
            $round: [{ $divide: [{ $divide: ['$totalCostCents', 100] }, '$totalShares'] }, 2],
          },
          currentPrice: '$stock.currentPrice',
          currentValue: { $round: [{ $multiply: ['$totalShares', '$stock.currentPrice'] }, 2] },
          profitLoss: {
            $round: [
              {
                $subtract: [
                  { $multiply: ['$totalShares', '$stock.currentPrice'] },
                  { $divide: ['$totalCostCents', 100] },
                ],
              },
              2,
            ],
          },
        },
      },
    ]);

    const member = await this.memberModel.findById(memberId).lean();
    const walletBalance = fromCents(
      typeof member?.walletBalanceCents === 'number'
        ? member.walletBalanceCents
        : toCents(member?.walletBalance ?? 0),
    );
    const portfolioValue = fromCents(
      positions.reduce((sum, position) => sum + toCents(position.currentValue), 0),
    );

    return {
      walletBalance,
      portfolioValue,
      totalValue: fromCents(toCents(walletBalance) + toCents(portfolioValue)),
      positions,
    };
  }

  async getOrderHistory(memberId: string, query: PaginationQueryDto) {
    const { page, limit, skip } = normalizePagination(query);
    const [data, total] = await Promise.all([
      this.orderModel
        .find({ memberId: new Types.ObjectId(memberId) })
        .populate('stockId', 'ticker companyName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.orderModel.countDocuments({ memberId: new Types.ObjectId(memberId) }),
    ]);

    return { data, total, page, limit };
  }

  private async publishPortfolioUpdated(memberId: string): Promise<void> {
    const portfolio = await this.getPortfolio(memberId);
    await this.notifications.sendPortfolioUpdated({
      memberId,
      walletBalance: portfolio.walletBalance,
      portfolioValue: portfolio.portfolioValue,
      totalValue: portfolio.totalValue,
      positionsCount: portfolio.positions.length,
    });
  }

  private schedulePortfolioUpdated(memberId: string): void {
    if (this.pendingPortfolioUpdates.has(memberId)) {
      return;
    }

    const timeout = setTimeout(() => {
      this.pendingPortfolioUpdates.delete(memberId);
      void this.publishPortfolioUpdated(memberId).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to publish portfolio update for ${memberId}: ${message}`);
      });
    }, 250);

    timeout.unref?.();
    this.pendingPortfolioUpdates.set(memberId, timeout);
  }
}
