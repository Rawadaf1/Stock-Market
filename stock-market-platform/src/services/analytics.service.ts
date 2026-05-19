import {
  BadRequestException,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../schemas/orders/order.schema';
import { Member, MemberDocument } from '../schemas/members/member.schema';
import { Stock, StockDocument } from '../schemas/stocks/stock.schema';
import { OrderStatus, OrderType, TransactionStatus, TransactionType } from '../types/index';
import { Transaction, TransactionDocument } from '../schemas/wallet/transaction.schema';
import {
  NegativeBalanceAlert,
  NegativeBalanceAlertDocument,
} from '../schemas/analytics/negative-balance-alert.schema';
import {
  ActiveMembersQueryDto,
  TopStocksQueryDto,
  TradingVolumeQueryDto,
} from '../dto/analytics/analytics-query.dto';
import { normalizePagination } from '../utils/index';

export interface TradingVolumeRow {
  date: string;
  sharesTraded: number;
  totalValue: number;
}

interface TotalCountRow {
  total: number;
}

interface TotalWalletRow {
  totalWallet: number;
}

interface TotalPositionsRow {
  totalPositionsValue: number;
}

@Injectable()
export class AnalyticsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AnalyticsService.name);
  private negativeBalanceTimer?: NodeJS.Timeout;

  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Member.name) private memberModel: Model<MemberDocument>,
    @InjectModel(Stock.name) private stockModel: Model<StockDocument>,
    @InjectModel(Transaction.name) private txModel: Model<TransactionDocument>,
    @InjectModel(NegativeBalanceAlert.name)
    private negativeBalanceAlertModel: Model<NegativeBalanceAlertDocument>,
    private config: ConfigService,
  ) {}

  private getAnalyticsMaxTimeMS(): number {
    const configured = Number(this.config.getOrThrow<string>('ANALYTICS_MAX_TIME_MS'));

    if (!Number.isFinite(configured) || configured <= 0) {
      throw new Error('ANALYTICS_MAX_TIME_MS must be a positive number');
    }

    return configured;
  }

  async onApplicationBootstrap(): Promise<void> {
    await this.refreshNegativeBalanceAlert();
    this.scheduleNextNegativeBalanceRefresh();
  }

  onApplicationShutdown(): void {
    if (this.negativeBalanceTimer) {
      clearTimeout(this.negativeBalanceTimer);
    }
  }

  async getTradingVolume(query: TradingVolumeQueryDto) {
    const fromDate = new Date(query.from);
    const toDate = new Date(query.to);
    if (fromDate > toDate) {
      throw new BadRequestException('from must be earlier than or equal to to');
    }

    const dateFormat = query.granularity === 'day' ? '%Y-%m-%d' : '%Y-%m';

    return this.orderModel
      .aggregate<TradingVolumeRow>([
        {
          $match: {
            stockId: new Types.ObjectId(query.stock_id),
            createdAt: { $gte: fromDate, $lte: toDate },
          },
        },
        { $project: { createdAt: 1, shares: 1, totalAmountCents: 1, totalAmount: 1 } },
        {
          $group: {
            _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
            sharesTraded: { $sum: '$shares' },
            totalValueCents: {
              $sum: {
                $ifNull: [
                  '$totalAmountCents',
                  { $round: [{ $multiply: ['$totalAmount', 100] }, 0] },
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: '$_id',
            sharesTraded: 1,
            totalValue: { $round: [{ $divide: ['$totalValueCents', 100] }, 2] },
          },
        },
      ])
      .option({ maxTimeMS: this.getAnalyticsMaxTimeMS() })
      .exec();
  }

  async getTopTradedStocks(query: TopStocksQueryDto) {
    const { page, limit, skip } = normalizePagination(query, 5);
    const [result] = await this.orderModel
      .aggregate<{
        data: Array<{
          stockId: Types.ObjectId;
          ticker: string;
          companyName: string;
          tradeCount: number;
          totalVolume: number;
        }>;
        total: TotalCountRow[];
      }>([
        { $project: { stockId: 1, shares: 1 } },
        {
          $group: {
            _id: '$stockId',
            tradeCount: { $sum: 1 },
            totalVolume: { $sum: '$shares' },
          },
        },
        { $sort: { tradeCount: -1 } },
        {
          $facet: {
            data: [
              { $skip: skip },
              { $limit: limit },
              {
                $lookup: {
                  from: 'stocks',
                  localField: '_id',
                  foreignField: '_id',
                  as: 'stock',
                  pipeline: [{ $project: { ticker: 1, companyName: 1 } }],
                },
              },
              { $unwind: '$stock' },
              {
                $project: {
                  _id: 0,
                  stockId: '$_id',
                  ticker: '$stock.ticker',
                  companyName: '$stock.companyName',
                  tradeCount: 1,
                  totalVolume: 1,
                },
              },
            ],
            total: [{ $count: 'total' }],
          },
        },
      ])
      .hint({ stockId: 1, shares: 1 })
      .option({ allowDiskUse: true, maxTimeMS: this.getAnalyticsMaxTimeMS() })
      .exec();

    const data = result?.data ?? [];
    const totalCount = result?.total[0]?.total ?? 0;
    return { data, total: totalCount, page, limit };
  }

  async getAum() {
    const [walletResult, positionsResult] = await Promise.all([
      // Sum of all member wallet balances
      this.memberModel
        .aggregate<TotalWalletRow>([
          {
            $group: {
              _id: null,
              totalWallet: {
                $sum: {
                  $cond: [
                    { $in: [{ $type: '$walletBalanceCents' }, ['missing', 'null']] },
                    { $round: [{ $multiply: [{ $ifNull: ['$walletBalance', 0] }, 100] }, 0] },
                    '$walletBalanceCents',
                  ],
                },
              },
            },
          },
          {
            $project: {
              _id: 0,
              totalWallet: { $round: [{ $divide: ['$totalWallet', 100] }, 2] },
            },
          },
        ])
        .option({ maxTimeMS: this.getAnalyticsMaxTimeMS() })
        .exec(),
      // Sum of (shares × currentPrice) for all open buy positions
      this.orderModel
        .aggregate<TotalPositionsRow>([
          {
            $match: {
              type: OrderType.BUY,
              status: OrderStatus.OPEN,
            },
          },
          {
            $addFields: {
              openShares: { $ifNull: ['$remainingShares', '$shares'] },
              currentStockId: '$stockId',
            },
          },
          { $match: { openShares: { $gt: 0 } } },
          { $project: { stockId: '$currentStockId', openShares: 1 } },
          {
            $lookup: {
              from: 'stocks',
              localField: 'stockId',
              foreignField: '_id',
              as: 'stock',
              pipeline: [{ $project: { currentPrice: 1 } }],
            },
          },
          { $unwind: '$stock' },
          {
            $group: {
              _id: null,
              totalPositionsValue: {
                $sum: { $multiply: ['$openShares', '$stock.currentPrice'] },
              },
            },
          },
        ])
        .option({ allowDiskUse: true, maxTimeMS: this.getAnalyticsMaxTimeMS() })
        .exec(),
    ]);

    const totalWallet = walletResult[0]?.totalWallet ?? 0;
    const totalPositionsValue = positionsResult[0]?.totalPositionsValue ?? 0;

    return {
      totalWallet: Math.round(totalWallet * 100) / 100,
      totalPositionsValue: Math.round(totalPositionsValue * 100) / 100,
      totalAum: Math.round((totalWallet + totalPositionsValue) * 100) / 100,
    };
  }

  async getMostActiveMembers(query: ActiveMembersQueryDto) {
    const days = Number(query.days ?? 30);
    const limit = normalizePagination({ limit: query.limit }, 10).limit;
    const since = new Date();
    since.setDate(since.getDate() - days);

    return this.orderModel
      .aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $project: { memberId: 1 } },
        {
          $group: {
            _id: '$memberId',
            tradeCount: { $sum: 1 },
          },
        },
        { $sort: { tradeCount: -1 } },
        { $limit: limit },
        {
          $lookup: {
            from: 'members',
            localField: '_id',
            foreignField: '_id',
            as: 'member',
            pipeline: [{ $project: { fullName: 1, email: 1 } }],
          },
        },
        { $unwind: '$member' },
        {
          $project: {
            _id: 0,
            memberId: '$_id',
            fullName: '$member.fullName',
            email: '$member.email',
            tradeCount: 1,
          },
        },
      ])
      .option({ allowDiskUse: true, maxTimeMS: this.getAnalyticsMaxTimeMS() })
      .exec();
  }

  async getSectorAllocation() {
    // Get total AUM first
    const aumData = await this.getAum();
    const totalAum = aumData.totalAum;

    const sectorData = await this.orderModel
      .aggregate([
        {
          $match: {
            type: OrderType.BUY,
            status: OrderStatus.OPEN,
          },
        },
        {
          $addFields: {
            openShares: { $ifNull: ['$remainingShares', '$shares'] },
          },
        },
        { $match: { openShares: { $gt: 0 } } },
        { $project: { stockId: 1, openShares: 1 } },
        {
          $lookup: {
            from: 'stocks',
            localField: 'stockId',
            foreignField: '_id',
            as: 'stock',
            pipeline: [{ $project: { sector: 1, currentPrice: 1 } }],
          },
        },
        { $unwind: '$stock' },
        {
          $group: {
            _id: '$stock.sector',
            sectorValue: {
              $sum: { $multiply: ['$openShares', '$stock.currentPrice'] },
            },
          },
        },
        {
          $project: {
            _id: 0,
            sector: '$_id',
            sectorValue: { $round: ['$sectorValue', 2] },
            percentage: {
              $round: [
                {
                  $multiply: [{ $divide: ['$sectorValue', totalAum === 0 ? 1 : totalAum] }, 100],
                },
                2,
              ],
            },
          },
        },
        { $sort: { sectorValue: -1 } },
      ])
      .option({ allowDiskUse: true, maxTimeMS: this.getAnalyticsMaxTimeMS() })
      .exec();

    return { totalAum, sectors: sectorData };
  }

  async getAdminSummary() {
    const [registeredMembersCount, growth, pendingWithdrawalsCount, negativeBalanceAlert] =
      await Promise.all([
        this.memberModel.countDocuments(),
        this.getMonthOverMonthGrowth(),
        this.txModel.countDocuments({
          type: TransactionType.WITHDRAWAL,
          status: TransactionStatus.PENDING,
        }),
        this.getLatestNegativeBalanceAlert(),
      ]);

    return {
      registeredMembersCount,
      monthOverMonthGrowth: growth,
      pendingWithdrawalsCount,
      negativeWalletBalanceAlert: negativeBalanceAlert,
    };
  }

  async getLatestNegativeBalanceAlert() {
    const latest = await this.negativeBalanceAlertModel.findOne({ key: 'latest' }).lean();
    if (latest) return latest;

    return this.refreshNegativeBalanceAlert();
  }

  async refreshNegativeBalanceAlert() {
    const filter = { walletBalanceCents: { $lt: 0 } };
    const [count, members] = await Promise.all([
      this.memberModel.countDocuments(filter),
      this.memberModel
        .find(filter)
        .select('fullName email walletBalance walletBalanceCents')
        .sort({ walletBalanceCents: 1 })
        .limit(500)
        .lean(),
    ]);

    const alertMembers = members.map((member) => ({
      memberId: member._id,
      fullName: member.fullName,
      email: member.email,
      walletBalance: member.walletBalance,
      walletBalanceCents: member.walletBalanceCents,
    }));

    return this.negativeBalanceAlertModel.findOneAndUpdate(
      { key: 'latest' },
      {
        key: 'latest',
        refreshedAt: new Date(),
        count,
        members: alertMembers,
      },
      { upsert: true, returnDocument: 'after' },
    );
  }

  private async getMonthOverMonthGrowth() {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [thisMonth, lastMonth] = await Promise.all([
      this.memberModel.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      this.memberModel.countDocuments({
        createdAt: { $gte: startOfLastMonth, $lt: startOfThisMonth },
      }),
    ]);

    const growthRate = lastMonth === 0 ? 100 : ((thisMonth - lastMonth) / lastMonth) * 100;

    return {
      thisMonth,
      lastMonth,
      growthRate: Math.round(growthRate * 100) / 100,
    };
  }

  private scheduleNextNegativeBalanceRefresh(): void {
    const refreshHour = Number(
      this.config.getOrThrow<string>('NEGATIVE_BALANCE_ALERT_REFRESH_HOUR'),
    );
    const now = new Date();
    const nextRun = new Date(now);
    nextRun.setHours(refreshHour, 0, 0, 0);

    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    this.negativeBalanceTimer = setTimeout(() => {
      void this.refreshNegativeBalanceAlert()
        .then(() => {
          this.logger.log('Negative balance alert refreshed');
        })
        .finally(() => this.scheduleNextNegativeBalanceRefresh());
    }, nextRun.getTime() - now.getTime());
  }
}
