import { LedgerError } from './errors.js';

// All money is whole kobo (1 naira = 100 kobo) held as a bigint. Never floats.
export type Kobo = bigint;
export type MoneyInput = bigint | number | string;

const MAX_KOBO = 9_223_372_036_854_775_807n; // the largest value the database column holds

export function parseKobo(input: MoneyInput, label = 'amount'): Kobo {
  let value: bigint;
  if (typeof input === 'bigint') {
    value = input;
  } else if (typeof input === 'number') {
    if (!Number.isSafeInteger(input)) {
      throw new LedgerError('INVALID_INPUT', `${label} must be a whole number of kobo`);
    }
    value = BigInt(input);
  } else if (/^\d+$/.test(input)) {
    value = BigInt(input);
  } else {
    throw new LedgerError('INVALID_INPUT', `${label} must be a whole number of kobo`);
  }
  if (value <= 0n) throw new LedgerError('INVALID_INPUT', `${label} must be greater than zero`);
  if (value > MAX_KOBO) throw new LedgerError('INVALID_INPUT', `${label} is too large`);
  return value;
}

// "500000" or "500000.50" (naira) -> kobo, without floating point.
export function nairaToKobo(naira: string | number): Kobo {
  const text = String(naira).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new LedgerError('INVALID_INPUT', 'naira amount must have at most 2 decimals');
  const whole = BigInt(match[1] ?? '0');
  const frac = BigInt((match[2] ?? '').padEnd(2, '0') || '0');
  return whole * 100n + frac;
}

export function formatKobo(kobo: Kobo): string {
  const negative = kobo < 0n;
  const abs = negative ? -kobo : kobo;
  const whole = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${negative ? '-' : ''}₦${whole}.${frac}`;
}
