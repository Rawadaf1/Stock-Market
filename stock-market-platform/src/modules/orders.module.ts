import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { OrdersController } from '../controllers/orders.controller';
import { OrdersService } from '../services/orders.service';
import { Order, OrderSchema } from '../schemas/orders/order.schema';
import { Member, MemberSchema } from '../schemas/members/member.schema';
import { Stock, StockSchema } from '../schemas/stocks/stock.schema';
import { Transaction, TransactionSchema } from '../schemas/wallet/transaction.schema';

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
