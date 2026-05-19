import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsController } from '../controllers/analytics.controller';
import { AnalyticsService } from '../services/analytics.service';
import { Order, OrderSchema } from '../schemas/orders/order.schema';
import { Member, MemberSchema } from '../schemas/members/member.schema';
import { Stock, StockSchema } from '../schemas/stocks/stock.schema';
import { Transaction, TransactionSchema } from '../schemas/wallet/transaction.schema';
import {
  NegativeBalanceAlert,
  NegativeBalanceAlertSchema,
} from '../schemas/analytics/negative-balance-alert.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Member.name, schema: MemberSchema },
      { name: Stock.name, schema: StockSchema },
      { name: Transaction.name, schema: TransactionSchema },
      { name: NegativeBalanceAlert.name, schema: NegativeBalanceAlertSchema },
    ]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
