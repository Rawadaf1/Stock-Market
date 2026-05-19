import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { Stock, StockDocument } from '../schemas/stocks/stock.schema';
import { OrderStatus, OrderType, TransactionStatus, TransactionType } from '../types/index';
import { fromCents, multiplyPriceByShares, normalizePagination, toCents } from '../utils/index';
import { Transaction, TransactionDocument } from '../schemas/wallet/transaction.schema';
import { BuyOrderDto, SellOrderDto } from '../dto/orders/order.dto';
import { Order, OrderDocument } from '../schemas/orders/order.schema';
import { PaginationQueryDto } from '../dto/common/pagination-query.dto';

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

interface SellTotals {
  totalSharesHeld: number;
  totalProceedsCents: number;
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
    @InjectModel(Transaction.name) private transactionModel: Model<TransactionDocument>,
    private notifications: KafkaProducerService,
  ) {}

  async buy(memberId: string, buyDto: BuyOrderDto) {
    let memberEmail = '';
    let executedTicker = '';
    let totalAmountCents = 0;
    let pricePerShareCents = 0;
    let createdOrder: OrderDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const stock = await this.getStockOrThrow(buyDto.stockId, session);
        if (!stock.isListed) throw new BadRequestException('Stock is not available for purchase');

        executedTicker = stock.ticker;
        pricePerShareCents = toCents(stock.currentPrice);
        totalAmountCents = multiplyPriceByShares(stock.currentPrice, buyDto.shares);

        const member = await this.getMemberOrThrow(memberId, session);
        memberEmail = member.email;

        await this.syncMemberBalanceCents(member, session);
        await this.deductWalletForBuy(member, totalAmountCents, session);

        createdOrder = await this.createBuyOrder(
          memberId,
          buyDto,
          pricePerShareCents,
          totalAmountCents,
          session,
        );

        await this.createOrderTransaction(
          memberId,
          TransactionType.BUY,
          totalAmountCents,
          createdOrder,
          `Bought ${buyDto.shares} shares of ${executedTicker}`,
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    if (!createdOrder) {
      throw new BadRequestException('Buy order was not completed');
    }

    await this.sendTradeNotification(
      memberEmail,
      'buy',
      executedTicker,
      buyDto.shares,
      totalAmountCents,
    );
    this.schedulePortfolioUpdated(memberId);

    return createdOrder;
  }

  async sell(memberId: string, sellDto: SellOrderDto) {
    let memberEmail = '';
    let executedTicker = '';
    let pricePerShareCents = 0;
    let totalProceedsCents = 0;
    let totalCostBasisCents = 0;
    let createdOrder: OrderDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const member = await this.getMemberOrThrow(memberId, session);
        const stock = await this.getStockOrThrow(sellDto.stockId, session);

        memberEmail = member.email;
        executedTicker = stock.ticker;
        pricePerShareCents = toCents(stock.currentPrice);

        const openBuyLots = await this.getOpenBuyLots(memberId, sellDto.stockId, session);
        const sellTotals = this.calculateSellTotals(
          openBuyLots,
          sellDto.shares,
          pricePerShareCents,
        );
        const transactionCostBasisCents = await this.consumeSellLotsFifo(
          openBuyLots,
          sellDto.shares,
          session,
        );
        const profitLossCents = sellTotals.totalProceedsCents - transactionCostBasisCents;
        const avgBuyPriceCents = Math.round(transactionCostBasisCents / sellDto.shares);

        totalProceedsCents = sellTotals.totalProceedsCents;
        totalCostBasisCents = transactionCostBasisCents;

        await this.syncMemberBalanceCents(member, session);
        await this.creditWalletAfterSell(memberId, totalProceedsCents, session);

        createdOrder = await this.createSellOrder(
          memberId,
          sellDto,
          pricePerShareCents,
          totalProceedsCents,
          profitLossCents,
          avgBuyPriceCents,
          session,
        );

        await this.createOrderTransaction(
          memberId,
          TransactionType.SELL,
          totalProceedsCents,
          createdOrder,
          `Sold ${sellDto.shares} shares of ${executedTicker}`,
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    if (!createdOrder) {
      throw new BadRequestException('Sell order was not completed');
    }

    await this.sendTradeNotification(
      memberEmail,
      'sell',
      executedTicker,
      sellDto.shares,
      totalProceedsCents,
    );
    this.schedulePortfolioUpdated(memberId);

    return { order: createdOrder, profitLoss: fromCents(totalProceedsCents - totalCostBasisCents) };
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

  private async getStockOrThrow(stockId: string, session: ClientSession): Promise<StockDocument> {
    const stock = await this.stockModel.findById(stockId).session(session);

    if (!stock) {
      throw new NotFoundException('Stock not found');
    }

    return stock;
  }

  private async getMemberOrThrow(
    memberId: string,
    session: ClientSession,
  ): Promise<MemberDocument> {
    const member = await this.memberModel.findById(memberId).session(session);

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    return member;
  }

  private async deductWalletForBuy(
    member: MemberDocument,
    totalAmountCents: number,
    session: ClientSession,
  ): Promise<void> {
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

    await this.syncWalletBalanceDisplay(updatedMember, session);
  }

  private async creditWalletAfterSell(
    memberId: string,
    totalProceedsCents: number,
    session: ClientSession,
  ): Promise<void> {
    const updatedMember = await this.memberModel.findByIdAndUpdate(
      memberId,
      { $inc: { walletBalanceCents: totalProceedsCents } },
      { returnDocument: 'after', session },
    );

    if (!updatedMember) {
      throw new NotFoundException('Member not found');
    }

    await this.syncWalletBalanceDisplay(updatedMember, session);
  }

  private async syncWalletBalanceDisplay(
    member: MemberDocument,
    session: ClientSession,
  ): Promise<void> {
    await this.memberModel.updateOne(
      { _id: member._id },
      { walletBalance: fromCents(this.getMemberBalanceCents(member)) },
      { session },
    );
  }

  private async createBuyOrder(
    memberId: string,
    buyDto: BuyOrderDto,
    pricePerShareCents: number,
    totalAmountCents: number,
    session: ClientSession,
  ): Promise<OrderDocument> {
    const [createdOrder] = await this.orderModel.create(
      [
        {
          memberId: new Types.ObjectId(memberId),
          stockId: new Types.ObjectId(buyDto.stockId),
          type: OrderType.BUY,
          status: OrderStatus.OPEN,
          shares: buyDto.shares,
          remainingShares: buyDto.shares,
          pricePerShare: fromCents(pricePerShareCents),
          pricePerShareCents,
          totalAmount: fromCents(totalAmountCents),
          totalAmountCents,
        },
      ],
      { session },
    );

    return createdOrder;
  }

  private async createSellOrder(
    memberId: string,
    sellDto: SellOrderDto,
    pricePerShareCents: number,
    totalProceedsCents: number,
    profitLossCents: number,
    avgBuyPriceCents: number,
    session: ClientSession,
  ): Promise<OrderDocument> {
    const [createdOrder] = await this.orderModel.create(
      [
        {
          memberId: new Types.ObjectId(memberId),
          stockId: new Types.ObjectId(sellDto.stockId),
          type: OrderType.SELL,
          status: OrderStatus.CLOSED,
          shares: sellDto.shares,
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

    return createdOrder;
  }

  private async createOrderTransaction(
    memberId: string,
    type: TransactionType,
    amountCents: number,
    createdOrder: OrderDocument,
    note: string,
    session: ClientSession,
  ): Promise<void> {
    await this.transactionModel.create(
      [
        {
          memberId: new Types.ObjectId(memberId),
          type,
          status: TransactionStatus.COMPLETED,
          amount: fromCents(amountCents),
          amountCents,
          orderId: createdOrder._id,
          note,
        },
      ],
      { session },
    );
  }

  private getOpenBuyLots(
    memberId: string,
    stockId: string,
    session: ClientSession,
  ): Promise<OrderDocument[]> {
    return this.orderModel
      .find({
        memberId: new Types.ObjectId(memberId),
        stockId: new Types.ObjectId(stockId),
        type: OrderType.BUY,
        status: OrderStatus.OPEN,
      })
      .sort({ createdAt: 1 })
      .session(session);
  }

  private calculateSellTotals(
    openBuyLots: OrderDocument[],
    requestedShares: number,
    pricePerShareCents: number,
  ): SellTotals {
    const totalSharesHeld = openBuyLots.reduce(
      (sum, buyOrder) => sum + (buyOrder.remainingShares ?? buyOrder.shares),
      0,
    );

    if (totalSharesHeld < requestedShares) {
      throw new BadRequestException(
        `Insufficient shares. Held: ${totalSharesHeld}, Requested: ${requestedShares}`,
      );
    }

    return {
      totalSharesHeld,
      totalProceedsCents: pricePerShareCents * requestedShares,
    };
  }

  private async consumeSellLotsFifo(
    openBuyLots: OrderDocument[],
    requestedShares: number,
    session: ClientSession,
  ): Promise<number> {
    let sharesToSell = requestedShares;
    let transactionCostBasisCents = 0;

    for (const buyOrder of openBuyLots) {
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

    return transactionCostBasisCents;
  }

  private async sendTradeNotification(
    email: string,
    type: 'buy' | 'sell',
    ticker: string,
    shares: number,
    totalAmountCents: number,
  ): Promise<void> {
    await this.notifications.sendTradeConfirmation({
      email,
      type,
      ticker,
      shares,
      totalAmount: fromCents(totalAmountCents),
    });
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
