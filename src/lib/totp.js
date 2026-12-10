import crypto from 'node:crypto';
import { sql } from '@/lib/db';
import { encJson, decJson } from '@/lib/crypto';

export { checkCode } from './totpcode.js';
import { b32 } from './totpcode.js';
// Optional 2-step login (authenticator app, RFC 6238); the secret is stored encrypted in the master table, so no schema change is needed.
const key = (id) => 'totp_' + id;
export async function totpSecret(id) {
  const [r] = await sql`SELECT value FROM master WHERE key = ${key(id)}`;
  return r ? decJson(Buffer.from(r.value.c, 'base64')) : null;
}
export async function totpOn(id) {
  const s = b32(crypto.randomBytes(20));
  await sql`INSERT INTO master (key, value) VALUES (${key(id)}, ${sql.json({ c: encJson(s).toString('base64') })}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  return s;
}
export const totpOff = (id) => sql`DELETE FROM master WHERE key = ${key(id)}`;
