import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(private config: ConfigService) {
    const port = Number(this.config.get<string>('MAIL_PORT') ?? 587);

    this.transporter = nodemailer.createTransport({
      host: this.config.get<string>('MAIL_HOST'),
      port,
      auth: {
        user: this.config.get<string>('MAIL_USER'),
        pass: this.config.get<string>('MAIL_PASS'),
      },
    });
  }

  async send(to: string, subject: string, html: string): Promise<void> {
    let lastError: unknown;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        await this.transporter.sendMail({
          from: this.config.get<string>('MAIL_FROM') ?? 'noreply@stockmarket.com',
          to,
          subject,
          html,
        });
        this.logger.log(`Email sent to ${to}: ${subject}`);
        return;
      } catch (error: unknown) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Email attempt ${attempt} failed for ${to}: ${message}`);

        if (attempt < 3) {
          await this.delay(500 * attempt);
        }
      }
    }

    const stack = lastError instanceof Error ? lastError.stack : undefined;
    this.logger.error(`Failed to send email to ${to} after 3 attempts`, stack);
  }

  private delay(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }
}
