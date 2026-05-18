import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { Order, OrderSchema } from './schemas/order.schema';
import { Member, MemberSchema } from '../members/schemas/member.schema';
import { Stock, StockSchema } from '../stocks/schemas/stock.schema';
import { Transaction, TransactionSchema } from '../wallet/schemas/transaction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
      { name: Member.name, schema: MemberSchema },
      { name: Stock.name, schema: StockSchema },
      { name: Transaction.name, schema: TransactionSchema },
    ]),
    // KafkaProducerService available globally via KafkaModule
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService, MongooseModule],
})
export class OrdersModule {}
