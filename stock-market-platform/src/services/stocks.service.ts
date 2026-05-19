import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model, Types } from 'mongoose';
import { Stock, StockDocument } from '../schemas/stocks/stock.schema';
import { PriceHistory, PriceHistoryDocument } from '../schemas/stocks/price-history.schema';
import { PriceAlert, PriceAlertDocument } from '../schemas/notifications/price-alert.schema';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { PriceAlertPayload } from '../kafka/kafka-events';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { CreateStockDto, UpdateStockDto, StockQueryDto } from '../dto/stocks/stock.dto';
import { escapeRegExp, normalizePagination } from '../utils/index';

@Injectable()
export class StocksService {
  constructor(
    @InjectConnection() private connection: Connection,
    @InjectModel(Stock.name) private stockModel: Model<StockDocument>,
    @InjectModel(PriceHistory.name) private priceHistoryModel: Model<PriceHistoryDocument>,
    @InjectModel(PriceAlert.name) private alertModel: Model<PriceAlertDocument>,
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    private notifications: KafkaProducerService,
  ) {}

  async create(dto: CreateStockDto): Promise<StockDocument> {
    let stock: StockDocument | undefined;
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const existing = await this.stockModel
          .findOne({ ticker: dto.ticker.toUpperCase() })
          .session(session);
        if (existing) throw new ConflictException(`Ticker ${dto.ticker} already exists`);

        [stock] = await this.stockModel.create(
          [
            {
              ...dto,
              ticker: dto.ticker.toUpperCase(),
            },
          ],
          { session },
        );

        await this.priceHistoryModel.create(
          [
            {
              stockId: stock._id,
              price: dto.currentPrice,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (!stock) throw new ConflictException(`Ticker ${dto.ticker} already exists`);
    return stock;
  }

  async findAll(query: StockQueryDto) {
    const { page, limit, skip } = normalizePagination(query);

    const filter: Record<string, unknown> = { isListed: true };

    if (query.sector) filter['sector'] = query.sector;
    if (query.search) {
      const search = escapeRegExp(query.search.trim());
      filter['$or'] = [
        { ticker: new RegExp(search, 'i') },
        { companyName: new RegExp(search, 'i') },
      ];
    }

    const [data, total] = await Promise.all([
      this.stockModel.find(filter).sort({ ticker: 1 }).skip(skip).limit(limit).lean(),
      this.stockModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }

  async findOne(id: string): Promise<StockDocument> {
    const stock = await this.stockModel.findById(id);
    if (!stock) throw new NotFoundException('Stock not found');
    return stock;
  }

  async update(id: string, dto: UpdateStockDto): Promise<StockDocument> {
    let updated: StockDocument | null = null;
    let alertPayloads: PriceAlertPayload[] = [];
    const session = await this.connection.startSession();

    try {
      await session.withTransaction(async () => {
        const stock = await this.stockModel.findById(id).session(session);
        if (!stock) throw new NotFoundException('Stock not found');

        if (dto.currentPrice !== undefined && dto.currentPrice !== stock.currentPrice) {
          await this.priceHistoryModel.create(
            [
              {
                stockId: stock._id,
                price: dto.currentPrice,
              },
            ],
            { session },
          );

          alertPayloads = await this.markCrossedPriceAlerts(
            id,
            stock.ticker,
            stock.currentPrice,
            dto.currentPrice,
            session,
          );
        }

        updated = await this.stockModel.findByIdAndUpdate(id, dto, {
          returnDocument: 'after',
          session,
        });
        if (!updated) throw new NotFoundException('Stock not found');
      });
    } finally {
      await session.endSession();
    }

    await Promise.all(alertPayloads.map((payload) => this.notifications.sendPriceAlert(payload)));

    return updated!;
  }

  async delist(id: string): Promise<StockDocument> {
    const updated = await this.stockModel.findByIdAndUpdate(
      id,
      { isListed: false },
      { returnDocument: 'after' },
    );
    if (!updated) throw new NotFoundException('Stock not found');
    return updated;
  }

  async getPriceHistory(stockId: string, days = 30) {
    const from = new Date();
    from.setDate(from.getDate() - days);

    return this.priceHistoryModel
      .find({ stockId: new Types.ObjectId(stockId), recordedAt: { $gte: from } })
      .sort({ recordedAt: 1 })
      .lean();
  }

  private async markCrossedPriceAlerts(
    stockId: string,
    ticker: string,
    oldPrice: number,
    newPrice: number,
    session: ClientSession,
  ): Promise<PriceAlertPayload[]> {
    const alerts = await this.alertModel
      .find({ stockId: new Types.ObjectId(stockId), triggered: false })
      .session(session)
      .lean();
    const triggeredAlerts: PriceAlertDocument[] = [];

    for (const alert of alerts) {
      const crossed =
        (oldPrice < alert.targetPrice && newPrice >= alert.targetPrice) ||
        (oldPrice > alert.targetPrice && newPrice <= alert.targetPrice);

      if (crossed) {
        const updatedAlert = await this.alertModel.findOneAndUpdate(
          { _id: alert._id, triggered: false },
          { triggered: true, triggeredAt: new Date() },
          { returnDocument: 'after', session },
        );

        if (!updatedAlert) continue;
        triggeredAlerts.push(updatedAlert);
      }
    }

    const memberIds = [...new Set(triggeredAlerts.map((alert) => alert.memberId.toString()))];
    if (memberIds.length === 0) return [];

    const members = await this.memberModel
      .find({ _id: { $in: memberIds.map((memberId) => new Types.ObjectId(memberId)) } })
      .select('email')
      .session(session)
      .lean();
    const emailByMemberId = new Map(members.map((member) => [member._id.toString(), member.email]));

    return triggeredAlerts
      .map((alert) => {
        const email = emailByMemberId.get(alert.memberId.toString());
        if (!email) return null;
        return {
          email,
          ticker,
          targetPrice: alert.targetPrice,
          currentPrice: newPrice,
        };
      })
      .filter((payload): payload is PriceAlertPayload => payload !== null);
  }
}
