// Creates tables, default lists, and the first admin account. Safe to re-run.
import fs from 'node:fs';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';

const { DATABASE_URL, ADMIN_USERNAME = 'admin', ADMIN_PASSWORD } = process.env;
if (!DATABASE_URL) throw new Error('Set DATABASE_URL');
const sql = postgres(DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
await sql.unsafe(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

const defaults = {
  doctors: [], staff: [], sales: [], impl: [],
  types: ['One Hair', 'Two Hair', '3–4 Hair', 'Partial', 'Transaction'].map((n, id) => ({ id, n, on: true })),
  punch: ['1.0', '1.2', '1.3'].map((n) => ({ n, on: true })),
};
for (const [k, v] of Object.entries(defaults)) await sql`INSERT INTO master (key, value) VALUES (${k}, ${sql.json(v)}) ON CONFLICT DO NOTHING`;

const [{ n }] = await sql`SELECT count(*)::int AS n FROM users WHERE role = 'ad'`;
if (!n) {
  if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 10) throw new Error('Set ADMIN_PASSWORD (10+ chars, letters and digits)');
  await sql`INSERT INTO users (username, name, role, password_hash, must_change)
            VALUES (${ADMIN_USERNAME.toLowerCase()}, 'ผู้ดูแลระบบ', 'ad', ${await bcrypt.hash(ADMIN_PASSWORD, 12)}, false)`;
  console.log(`Created admin "${ADMIN_USERNAME}" `);
} else console.log('Admin already exists');
await sql.end();
