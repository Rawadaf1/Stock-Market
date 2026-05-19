import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StocksController } from '../controllers/stocks.controller';
import { StocksService } from '../services/stocks.service';
import { Stock, StockSchema } from '../schemas/stocks/stock.schema';
import { PriceHistory, PriceHistorySchema } from '../schemas/stocks/price-history.schema';
import { PriceAlert, PriceAlertSchema } from '../schemas/notifications/price-alert.schema';
import { Member, MemberSchema } from '../schemas/members/member.schema';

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
