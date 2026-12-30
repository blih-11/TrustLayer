import { createHmac, timingSafeEqual } from 'node:crypto';

export class PaymentsUnavailable extends Error {}

export type Checkout = {
  email: string;
  /** Kobo. */
  amount: number;
  reference: string;
  subaccount: string;
  channel: 'card' | 'bank_transfer';
  applicationId: string;
};

export type Verified = { status: string; amount: number; currency: string };

export interface PaymentProvider {
  /** Returns the address of the hosted payment page. */
  start(checkout: Checkout): Promise<string>;
  /** null when Paystack has no record of the reference. */
  verify(reference: string): Promise<Verified | null>;
}

const secretKey = () => process.env.PAYSTACK_SECRET_KEY ?? '';

export async function paystackRequest(path: string, body?: unknown) {
  if (!secretKey()) throw new PaymentsUnavailable('PAYSTACK_SECRET_KEY is not set');
  let res: Response;
  try {
    res = await fetch(`https://api.paystack.co${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${secretKey()}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new PaymentsUnavailable('Paystack could not be reached');
  }
  const json = (await res.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  } | null;
  return { ok: res.ok && json?.status === true, status: res.status, json };
}

const paystack: PaymentProvider = {
  async start(c) {
    const res = await paystackRequest('/transaction/initialize', {
      email: c.email,
      amount: c.amount,
      currency: 'NGN',
      reference: c.reference,
      subaccount: c.subaccount,
      // TrustLayer's account bears Paystack's fee, so the hospital is not short-paid.
      bearer: 'account',
      channels: [c.channel],
      metadata: { applicationId: c.applicationId },
      ...(process.env.PAYSTACK_CALLBACK_URL
        ? { callback_url: process.env.PAYSTACK_CALLBACK_URL }
        : {}),
    });
    const url = res.json?.data?.authorization_url;
    if (!res.ok || typeof url !== 'string') {
      throw new PaymentsUnavailable(
        `Paystack refused to start: ${res.json?.message ?? res.status}`,
      );
    }
    return url;
  },
  async verify(reference) {
    const res = await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
    const data = res.json?.data;
    if (res.ok && data) {
      return {
        status: String(data.status),
        amount: Number(data.amount),
        currency: String(data.currency),
      };
    }
    if (res.status === 400 || res.status === 404) return null;
    throw new PaymentsUnavailable(`Paystack answered ${res.status}`);
  },
};

export let paymentProvider: PaymentProvider = paystack;

export function setPaymentProvider(next: PaymentProvider) {
  paymentProvider = next;
}

/** Paystack signs the exact bytes of each webhook with the secret key (HMAC SHA-512). */
export function validSignature(body: Buffer, signature: string): boolean {
  if (!secretKey()) return false;
  const expected = Buffer.from(createHmac('sha512', secretKey()).update(body).digest('hex'));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
