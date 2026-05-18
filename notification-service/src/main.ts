import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap(): Promise<void> {
  const logger = new Logger('NotificationService');

  const brokers = (process.env['KAFKA_BROKERS'] ?? 'localhost:9092').split(',');

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: 'notification-service',
        brokers,
      },
      consumer: {
        groupId: 'notification-consumer-group',
      },
    },
  });

  await app.listen();
  logger.log(`📬 Notification Service connected to Kafka brokers: ${brokers.join(', ')}`);
}

bootstrap();
