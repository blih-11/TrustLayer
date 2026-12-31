// Sample hospitals for local development. Safe to run again.
import { pool } from '../src/db.js';
import { hashPin } from '../src/modules/identity/pin.js';

if (process.env.NODE_ENV === 'production') throw new Error('Sample data is not for production.');

const samples = [
  ['Sample General Hospital', 'General hospital', 'Lagos', 'Lekki', ['Surgery', 'Maternity']],
  ['Sample Eye Clinic', 'Specialist clinic', 'Lagos', 'Ikeja', ['Ophthalmology']],
  ['Sample Family Clinic', 'Clinic', 'Abuja', 'Wuse', ['General practice', 'Diagnostics']],
] as const;

for (const [name, category, city, area, services] of samples) {
  const added = await pool.query<{ id: string }>(
    `insert into hospitals (name, category, city, area, address, hours, services, participating)
     select $1, $2, $3, $4, $5, 'Open 24 hours', $6, true
     where not exists (select 1 from hospitals where name = $1)
     returning id`,
    [name, category, city, area, `1 Sample Road, ${area}`, services],
  );
  if (added.rows[0]) {
    await pool.query(
      'insert into hospital_branches (hospital_id, name, address) values ($1, $2, $3)',
      [added.rows[0].id, 'Main branch', `1 Sample Road, ${area}`],
    );
  }
}
// Sample portal sign-ins, matching the app mock. Password for all: TrustLayer1
const staff = [
  ['admin', 'Sample Admin', 'administrator'],
  ['finance', 'Sample Finance', 'finance_officer'],
  ['frontdesk', 'Sample Front Desk', 'front_desk'],
  ['medical', 'Sample Medical', 'medical_staff'],
] as const;
const passwordHash = await hashPin('TrustLayer1');
for (const [user, name, role] of staff) {
  await pool.query(
    `insert into hospital_staff (hospital_id, name, email, role, branch_id, status, password_hash)
     select h.id, $1, $2, $3, b.id, 'active', $4
     from hospitals h join hospital_branches b on b.hospital_id = h.id
     where h.name = 'Sample General Hospital' limit 1
     on conflict (email) do nothing`,
    [name, `${user}@samplehospital.example`, role, passwordHash],
  );
}
// A made-up settlement account, for the mock bank.
await pool.query(
  `update hospitals set settlement_bank_code = '000', settlement_account = '0000000000'
   where name like 'Sample %' and settlement_account is null`,
);
console.log('Sample hospitals and staff are ready.');
await pool.end();
