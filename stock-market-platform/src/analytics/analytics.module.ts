import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { Order, OrderSchema } from '../orders/schemas/order.schema';
import { Member, MemberSchema } from '../members/schemas/member.schema';
import { Stock, StockSchema } from '../stocks/schemas/stock.schema';
import { Transaction, TransactionSchema } from '../wallet/schemas/transaction.schema';
import {
  NegativeBalanceAlert,
  NegativeBalanceAlertSchema,
} from './schemas/negative-balance-alert.schema';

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
