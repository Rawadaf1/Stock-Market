import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StocksController } from './stocks.controller';
import { StocksService } from './stocks.service';
import { Stock, StockSchema } from './schemas/stock.schema';
import { PriceHistory, PriceHistorySchema } from './schemas/price-history.schema';
import { PriceAlert, PriceAlertSchema } from '../notifications/schemas/price-alert.schema';
import { Member, MemberSchema } from '../members/schemas/member.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Stock.name, schema: StockSchema },
      { name: PriceHistory.name, schema: PriceHistorySchema },
      { name: PriceAlert.name, schema: PriceAlertSchema },
      { name: Member.name, schema: MemberSchema },
    ]),
    // KafkaProducerService available globally via KafkaModule
  ],
  controllers: [StocksController],
  providers: [StocksService],
  exports: [StocksService, MongooseModule],
})
export class StocksModule {}
