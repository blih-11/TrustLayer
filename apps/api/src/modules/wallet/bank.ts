import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export class BankUnavailable extends Error {}

export type Transfer = {
  /** Same reference, same transfer: the bank must never pay it twice. */
  reference: string;
  fromAccount: string;
  toBankCode: string;
  toAccount: string;
  amount: number; // whole naira
};

/** What the lending bank must offer. The real adapter waits for its API documents. */
export interface Bank {
  createAccount(userId: string): Promise<{ accountNumber: string; bankName: string }>;
  resolveAccount(bankCode: string, accountNumber: string): Promise<string | null>;
  transfer(transfer: Transfer): Promise<'success' | 'pending' | 'failed'>;
}

// Development only. It moves no money.
export const mockBank: Bank = {
  async createAccount() {
    return { accountNumber: `99${randomInt(10_000_000, 99_999_999)}`, bankName: 'Test Bank' };
  },
  async resolveAccount(_bankCode, accountNumber) {
    return accountNumber.endsWith('1') ? 'SOMEONE ELSE' : 'OKAFOR ADAEZE';
  },
  async transfer() {
    return 'success';
  },
};

const refuse = async (): Promise<never> => {
  throw new BankUnavailable('No bank is connected');
};

export let bank: Bank =
  process.env.NODE_ENV === 'production'
    ? { createAccount: refuse, resolveAccount: refuse, transfer: refuse }
    : mockBank;

export function setBank(next: Bank) {
  bank = next;
}

export const signBankEvent = (body: Buffer | string, secret: string) =>
  createHmac('sha256', secret).update(body).digest('hex');

/** Events are refused unless BANK_WEBHOOK_SECRET is at least 32 characters. */
export function validBankSignature(body: Buffer, signature: string): boolean {
  const secret = process.env.BANK_WEBHOOK_SECRET ?? '';
  if (secret.length < 32) return false;
  const expected = Buffer.from(signBankEvent(body, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
