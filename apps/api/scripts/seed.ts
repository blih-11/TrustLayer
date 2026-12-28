// Sample hospitals for local development. Safe to run again.
import { pool } from '../src/db.js';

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
console.log('Sample hospitals are ready.');
await pool.end();
