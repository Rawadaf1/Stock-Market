import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { NotificationsService } from '../services/notifications.service';
import { NotificationsController } from '../controllers/notifications.controller';
import { PriceAlert, PriceAlertSchema } from '../schemas/notifications/price-alert.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: PriceAlert.name, schema: PriceAlertSchema }])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
