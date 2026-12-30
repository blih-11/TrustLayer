// Links a hospital to its Paystack subaccount:
//   pnpm --filter @trustlayer/api set-subaccount "Sample General Hospital" ACCT_xxxxxxxx
import { pool } from '../src/db.js';
import { paystackRequest } from '../src/modules/payments/paystack.js';

const [name, code] = process.argv.slice(2);
if (!name || !code || !/^ACCT_[A-Za-z0-9]+$/.test(code)) {
  throw new Error('Usage: set-subaccount "<hospital name>" ACCT_xxxxxxxx');
}

// The hospital must get the whole deposit, so TrustLayer's share has to be 0%.
const found = await paystackRequest(`/subaccount/${code}`);
if (!found.ok) throw new Error(`Paystack does not know ${code}: ${found.json?.message}`);
if (Number(found.json?.data?.percentage_charge) !== 0) {
  throw new Error('Set this subaccount\u2019s percentage charge to 0 in Paystack first.');
}

const saved = await pool.query('update hospitals set paystack_subaccount = $2 where name = $1', [
  name,
  code,
]);
console.log(saved.rowCount ? `${name} will receive deposits in ${code}.` : 'No such hospital.');
await pool.end();
