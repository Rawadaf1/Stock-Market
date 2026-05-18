// TODO: Centralize these Kafka contracts in a shared package when the monorepo
// has a shared TypeScript build/path setup used by both services.
export const KAFKA_TOPICS = {
  NOTIFICATION_OTP: 'notification.otp',
  NOTIFICATION_WALLET_CREDIT: 'notification.wallet_credit',
  NOTIFICATION_TRADE_CONFIRMATION: 'notification.trade_confirmation',
  NOTIFICATION_PRICE_ALERT: 'notification.price_alert',
  NOTIFICATION_CMS_PROVISIONED: 'notification.cms_provisioned',
  NOTIFICATION_WITHDRAWAL_REVIEW: 'notification.withdrawal_review',
  PORTFOLIO_UPDATED: 'portfolio.updated',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];

// ---- Payload types ----

export interface OtpPayload {
  email: string;
  otp: string;
}

export interface WalletCreditPayload {
  email: string;
  amount: number;
  balance: number;
}

export interface TradeConfirmationPayload {
  email: string;
  type: 'buy' | 'sell';
  ticker: string;
  shares: number;
  totalAmount: number;
}

export interface PriceAlertPayload {
  email: string;
  ticker: string;
  targetPrice: number;
  currentPrice: number;
}

export interface CmsProvisionedPayload {
  email: string;
  tempPassword: string;
  role: string;
}

export interface WithdrawalReviewPayload {
  email: string;
  status: 'approved' | 'rejected';
  amount: number;
  note?: string;
}

export interface PortfolioUpdatedPayload {
  memberId: string;
  walletBalance: number;
  portfolioValue: number;
  totalValue: number;
  positionsCount: number;
}
