import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';

import { KafkaModule } from './kafka/kafka.module';
import { AuthModule } from './modules/auth.module';
import { MembersModule } from './modules/members.module';
import { StocksModule } from './modules/stocks.module';
import { OrdersModule } from './modules/orders.module';
import { WalletModule } from './modules/wallet.module';
import { NotificationsModule } from './modules/notifications.module';
import { AnalyticsModule } from './modules/analytics.module';
import { CmsModule } from './modules/cms.module';
import { DatabaseModule } from './modules/database.module';
import { AppController } from './controllers/app.controller';
import { validateEnvironment } from './config/env.validation';

@Module({
  imports: [
    // Config must be first
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../.env',
      validate: validateEnvironment,
    }),

    // MongoDB
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        maxPoolSize: Number(config.getOrThrow<string>('MONGODB_MAX_POOL_SIZE')),
        serverSelectionTimeoutMS: Number(
          config.getOrThrow<string>('MONGODB_SERVER_SELECTION_TIMEOUT_MS'),
        ),
      }),
      inject: [ConfigService],
    }),

    // Rate limiting for auth endpoints
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => [
        {
          ttl: Number(config.getOrThrow<string>('THROTTLE_TTL')) * 1000,
          limit: Number(config.getOrThrow<string>('THROTTLE_LIMIT')),
        },
      ],
      inject: [ConfigService],
    }),

    // Kafka global producer must come before domain modules
    KafkaModule,

    // Domain modules
    AuthModule,
    MembersModule,
    StocksModule,
    OrdersModule,
    WalletModule,
    NotificationsModule,
    AnalyticsModule,
    CmsModule,
    DatabaseModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
