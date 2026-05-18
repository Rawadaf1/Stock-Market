export enum UserRole {
  MEMBER = 'member',
}

export enum CmsRole {
  ADMINISTRATOR = 'administrator',
  ANALYST = 'analyst',
  SUPPORT_AGENT = 'support_agent',
}

export enum TransactionType {
  DEPOSIT = 'deposit',
  WITHDRAWAL = 'withdrawal',
  BUY = 'buy',
  SELL = 'sell',
  MANUAL_ADJUSTMENT = 'manual_adjustment',
}

export enum TransactionStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

export enum OrderType {
  BUY = 'buy',
  SELL = 'sell',
}

export enum OrderStatus {
  OPEN = 'open',
  CLOSED = 'closed',
}

export enum MemberStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
}

export enum MemberAuditAction {
  SUSPENDED = 'suspended',
  REINSTATED = 'reinstated',
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole | CmsRole;
  isCms: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AuthenticatedRequest {
  user?: JwtPayload;
  ip?: string;
  body?: {
    email?: string;
  };
}
