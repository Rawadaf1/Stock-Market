import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as nodemailer from 'nodemailer';
import { CreatePriceAlertDto } from '../dto/notifications/create-price-alert.dto';
import { PriceAlert, PriceAlertDocument } from '../schemas/notifications/price-alert.schema';
import { AlertsQueryDto } from '../dto/notifications/alerts-query.dto';
import { normalizePagination } from '../utils/index';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    private config: ConfigService,
    @InjectModel(PriceAlert.name)
    private alertModel: Model<PriceAlertDocument>,
  ) {
    this.transporter = nodemailer.createTransport({
      host: this.config.getOrThrow<string>('MAIL_HOST'),
      port: Number(this.config.getOrThrow<string>('MAIL_PORT')),
      auth: {
        user: this.config.getOrThrow<string>('MAIL_USER'),
        pass: this.config.getOrThrow<string>('MAIL_PASS'),
      },
    });
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: `"Stock Market" <${this.config.getOrThrow<string>('MAIL_FROM')}>`,
        to,
        subject,
        html,
      });
      this.logger.log(`Email sent to ${to}: ${subject}`);
    } catch (err) {
      this.logger.error(`Failed to send email to ${to}: ${String(err)}`);
    }
  }

  async sendOtp(email: string, otp: string): Promise<void> {
    const expiresMinutes = this.config.getOrThrow<string>('OTP_EXPIRES_MINUTES');

    await this.send(
      email,
      'Your OTP Verification Code',
      `<p>Your verification code is: <strong>${otp}</strong></p>
       <p>This code expires in ${expiresMinutes} minutes.</p>`,
    );
  }

  async sendWalletCredit(email: string, amount: number, balance: number): Promise<void> {
    await this.send(
      email,
      'Wallet Credited',
      `<p>Your wallet has been credited with <strong>$${amount.toFixed(2)}</strong>.</p>
       <p>New balance: <strong>$${balance.toFixed(2)}</strong></p>`,
    );
  }

  async sendTradeConfirmation(
    email: string,
    type: 'buy' | 'sell',
    ticker: string,
    shares: number,
    totalAmount: number,
  ): Promise<void> {
    await this.send(
      email,
      `Trade Confirmation - ${type.toUpperCase()} ${ticker}`,
      `<p>Your <strong>${type.toUpperCase()}</strong> order has been executed.</p>
       <ul>
         <li>Stock: <strong>${ticker}</strong></li>
         <li>Shares: <strong>${shares}</strong></li>
         <li>Total: <strong>$${totalAmount.toFixed(2)}</strong></li>
       </ul>`,
    );
  }

  async sendPriceAlert(
    email: string,
    ticker: string,
    targetPrice: number,
    currentPrice: number,
  ): Promise<void> {
    await this.send(
      email,
      `Price Alert Triggered - ${ticker}`,
      `<p>Your price alert for <strong>${ticker}</strong> has been triggered.</p>
       <p>Target: $${targetPrice} | Current: $${currentPrice}</p>`,
    );
  }

  async sendCmsAccountProvisioned(
    email: string,
    tempPassword: string,
    role: string,
  ): Promise<void> {
    await this.send(
      email,
      'Your CMS Account Has Been Created',
      `<p>Welcome to the Stock Market Platform CMS.</p>
       <p>Your role: <strong>${role}</strong></p>
       <p>Temporary password: <strong>${tempPassword}</strong></p>
      <p>Please change your password after first login.</p>`,
    );
  }

  async createAlert(memberId: string, dto: CreatePriceAlertDto) {
    const alert = await this.alertModel.create({
      memberId: new Types.ObjectId(memberId),
      stockId: new Types.ObjectId(dto.stockId),
      targetPrice: dto.targetPrice,
    });
    return alert;
  }

  async getMyAlerts(memberId: string, query: AlertsQueryDto) {
    const { page, limit, skip } = normalizePagination(query);
    const filter = { memberId: new Types.ObjectId(memberId) };
    const [data, total] = await Promise.all([
      this.alertModel
        .find(filter)
        .populate('stockId', 'ticker companyName currentPrice')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.alertModel.countDocuments(filter),
    ]);

    return { data, total, page, limit };
  }
}
