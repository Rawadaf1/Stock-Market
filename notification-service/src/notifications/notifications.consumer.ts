import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { ConfigService } from '@nestjs/config';
import { EmailService } from './email.service';
import {
  KAFKA_TOPICS,
  OtpPayload,
  WalletCreditPayload,
  TradeConfirmationPayload,
  PriceAlertPayload,
  CmsProvisionedPayload,
  WithdrawalReviewPayload,
} from '../kafka-events';

@Controller()
export class NotificationsConsumer {
  private readonly logger = new Logger(NotificationsConsumer.name);

  constructor(
    private readonly emailService: EmailService,
    private readonly config: ConfigService,
  ) {}

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_OTP)
  async handleOtp(@Payload() payload: OtpPayload): Promise<void> {
    this.logger.log(`[OTP] Sending to ${payload.email}`);
    const expiresMinutes = this.config.getOrThrow<string>('OTP_EXPIRES_MINUTES');

    await this.emailService.send(
      payload.email,
      'Your OTP Verification Code',
      `<p>Your verification code is: <strong>${payload.otp}</strong></p>
       <p>This code expires in ${expiresMinutes} minutes.</p>`,
    );
  }

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_WALLET_CREDIT)
  async handleWalletCredit(@Payload() payload: WalletCreditPayload): Promise<void> {
    this.logger.log(`[WALLET_CREDIT] Sending to ${payload.email}`);
    await this.emailService.send(
      payload.email,
      'Wallet Credited',
      `<p>Your wallet has been credited with <strong>$${payload.amount.toFixed(2)}</strong>.</p>
       <p>New balance: <strong>$${payload.balance.toFixed(2)}</strong></p>`,
    );
  }

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_TRADE_CONFIRMATION)
  async handleTradeConfirmation(@Payload() payload: TradeConfirmationPayload): Promise<void> {
    this.logger.log(`[TRADE] Sending ${payload.type.toUpperCase()} confirmation to ${payload.email}`);
    await this.emailService.send(
      payload.email,
      `Trade Confirmation - ${payload.type.toUpperCase()} ${payload.ticker}`,
      `<p>Your <strong>${payload.type.toUpperCase()}</strong> order has been executed.</p>
       <ul>
         <li>Stock: <strong>${payload.ticker}</strong></li>
         <li>Shares: <strong>${payload.shares}</strong></li>
         <li>Total: <strong>$${payload.totalAmount.toFixed(2)}</strong></li>
       </ul>`,
    );
  }

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_PRICE_ALERT)
  async handlePriceAlert(@Payload() payload: PriceAlertPayload): Promise<void> {
    this.logger.log(`[PRICE_ALERT] Sending to ${payload.email}`);
    await this.emailService.send(
      payload.email,
      `Price Alert Triggered - ${payload.ticker}`,
      `<p>Your price alert for <strong>${payload.ticker}</strong> has been triggered.</p>
       <p>Target: <strong>$${payload.targetPrice}</strong> | Current: <strong>$${payload.currentPrice}</strong></p>`,
    );
  }

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_CMS_PROVISIONED)
  async handleCmsProvisioned(@Payload() payload: CmsProvisionedPayload): Promise<void> {
    this.logger.log(`[CMS_ACCOUNT] Sending to ${payload.email}`);
    await this.emailService.send(
      payload.email,
      'Your CMS Account Has Been Created',
      `<p>Welcome to the Stock Market Platform CMS.</p>
       <p>Your role: <strong>${payload.role}</strong></p>
       <p>Temporary password: <strong>${payload.tempPassword}</strong></p>
       <p>Please change your password after first login.</p>`,
    );
  }

  @MessagePattern(KAFKA_TOPICS.NOTIFICATION_WITHDRAWAL_REVIEW)
  async handleWithdrawalReview(@Payload() payload: WithdrawalReviewPayload): Promise<void> {
    this.logger.log(`[WITHDRAWAL] Sending ${payload.status} notice to ${payload.email}`);
    await this.emailService.send(
      payload.email,
      `Withdrawal ${payload.status.toUpperCase()}`,
      `<p>Your withdrawal request for <strong>$${payload.amount.toFixed(2)}</strong> was <strong>${payload.status}</strong>.</p>
       ${payload.note ? `<p>Note: ${payload.note}</p>` : ''}`,
    );
  }
}
