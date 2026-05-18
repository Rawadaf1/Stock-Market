import { Module } from '@nestjs/common';
import { NotificationsConsumer } from './notifications.consumer';
import { EmailService } from './email.service';

@Module({
  providers: [EmailService, NotificationsConsumer],
  controllers: [NotificationsConsumer],
})
export class NotificationsModule {}
