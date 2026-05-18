import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { PriceAlert, PriceAlertSchema } from './schemas/price-alert.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: PriceAlert.name, schema: PriceAlertSchema }])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
