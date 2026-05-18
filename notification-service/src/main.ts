import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common';

async function bootstrap(): Promise<void> {
  const logger = new Logger('NotificationService');
  const configContext = await NestFactory.createApplicationContext(AppModule, { logger: false });
  const config = configContext.get(ConfigService);

  const brokers = config.getOrThrow<string>('KAFKA_BROKERS').split(',');
  const clientId = config.getOrThrow<string>('NOTIFICATION_KAFKA_CLIENT_ID');
  const groupId = config.getOrThrow<string>('NOTIFICATION_KAFKA_CONSUMER_GROUP_ID');

  await configContext.close();

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId,
        brokers,
      },
      consumer: {
        groupId,
      },
    },
  });

  await app.listen();
  logger.log(`📬 Notification Service connected to Kafka brokers: ${brokers.join(', ')}`);
}

bootstrap();
