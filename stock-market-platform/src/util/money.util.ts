export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new Error('Amount must be finite');
  }

  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function multiplyPriceByShares(price: number, shares: number): number {
  return toCents(price) * shares;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}
