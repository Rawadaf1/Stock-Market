import { Types } from 'mongoose';

export function isValidObjectId(id: string): boolean {
  return Types.ObjectId.isValid(id);
}

export function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function isOtpExpired(createdAt: Date, expiresMinutes: number): boolean {
  const now = new Date();
  const diff = (now.getTime() - createdAt.getTime()) / 1000 / 60;
  return diff > expiresMinutes;
}

export function isAtLeast18(dob: Date): boolean {
  const today = new Date();
  const age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    return age - 1 >= 18;
  }
  return age >= 18;
}

export function paginate<T>(data: T[], total: number, page: number, limit: number) {
  return { data, total, page, limit };
}

export { fromCents, multiplyPriceByShares, roundMoney, toCents } from './money.util';
export {
  DEFAULT_LIMIT,
  DEFAULT_PAGE,
  MAX_PAGE_LIMIT,
  escapeRegExp,
  normalizePagination,
} from './pagination.util';
export type { NormalizedPagination, PaginationOptions } from './pagination.util';
