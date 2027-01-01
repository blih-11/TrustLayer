// Local testing with the mock bank. The API must be running.
//   pnpm --filter @trustlayer/api bank-test <walletAccount> <amount>             patient transfer
//   pnpm --filter @trustlayer/api bank-test <walletAccount> <amount> HF-2026-0001  lender payment
import { randomBytes } from 'node:crypto';
import { signBankEvent } from '../src/modules/wallet/bank.js';

const [accountNumber, amount, applicationReference] = process.argv.slice(2);
const secret = process.env.BANK_WEBHOOK_SECRET ?? '';
if (process.env.NODE_ENV === 'production') throw new Error('Test tool only.');
if (!accountNumber || !amount || secret.length < 32) {
  throw new Error(
    'Usage: bank-test <walletAccount> <amount> [reference]. Set BANK_WEBHOOK_SECRET.',
  );
}
const body = JSON.stringify({
  type: 'credit',
  reference: `TEST-${randomBytes(8).toString('hex')}`,
  accountNumber,
  amount: Number(amount),
  source: applicationReference ? 'lender' : 'customer',
  applicationReference,
});
const res = await fetch(`http://localhost:${process.env.PORT ?? 4000}/webhooks/bank`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-bank-signature': signBankEvent(body, secret) },
  body,
});
console.log(`Bank event sent: ${res.status}`);
