import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Kafka, Producer, CompressionTypes } from 'kafkajs';
import {
  KAFKA_TOPICS,
  OtpPayload,
  WalletCreditPayload,
  TradeConfirmationPayload,
  PriceAlertPayload,
  CmsProvisionedPayload,
  WithdrawalReviewPayload,
  PortfolioUpdatedPayload,
} from './kafka-events';

@Injectable()
export class KafkaProducerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaProducerService.name);
  private readonly publishTimeoutMs: number;
  private producer: Producer;

  constructor(private config: ConfigService) {
    this.publishTimeoutMs = Number(this.config.getOrThrow<string>('KAFKA_PUBLISH_TIMEOUT_MS'));
    const kafka = new Kafka({
      clientId: this.config.getOrThrow<string>('KAFKA_CLIENT_ID'),
      brokers: this.config.getOrThrow<string>('KAFKA_BROKERS').split(','),
      requestTimeout: this.publishTimeoutMs,
    });
    this.producer = kafka.producer();
  }

  async onModuleInit(): Promise<void> {
    await this.producer.connect();
    this.logger.log('Kafka producer connected');
  }

  async onModuleDestroy(): Promise<void> {
    await this.producer.disconnect();
  }

  private publish(topic: string, payload: unknown): Promise<void> {
    void this.producer
      .send({
        topic,
        compression: CompressionTypes.None,
        messages: [{ value: JSON.stringify(payload) }],
        timeout: this.publishTimeoutMs,
      })
      .then(() => {
        this.logger.log(`Event published to ${topic}`);
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to publish to ${topic}: ${message}`);
      });

    return Promise.resolve();
  }

  async sendOtp(payload: OtpPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_OTP, payload);
  }

  async sendWalletCredit(payload: WalletCreditPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_WALLET_CREDIT, payload);
  }

  async sendTradeConfirmation(payload: TradeConfirmationPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_TRADE_CONFIRMATION, payload);
  }

  async sendPriceAlert(payload: PriceAlertPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_PRICE_ALERT, payload);
  }

  async sendCmsAccountProvisioned(payload: CmsProvisionedPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_CMS_PROVISIONED, payload);
  }

  async sendWithdrawalReview(payload: WithdrawalReviewPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.NOTIFICATION_WITHDRAWAL_REVIEW, payload);
  }

  async sendPortfolioUpdated(payload: PortfolioUpdatedPayload): Promise<void> {
    await this.publish(KAFKA_TOPICS.PORTFOLIO_UPDATED, payload);
  }
}
