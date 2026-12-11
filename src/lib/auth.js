import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import bcrypt from 'bcryptjs';
import { sql } from './db';

export const IDLE_MS = 30 * 24 * 60 * 60 * 1000; // clinic asked to stay signed in: out after 30 days idle
export const MAX_MS = 90 * 24 * 60 * 60 * 1000; // and always after 90 days
const prod = process.env.NODE_ENV === 'production';
export const COOKIE = prod ? '__Host-sid' : 'sid';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

export const hashPassword = (p) => bcrypt.hash(p, 12);
export const checkPassword = (p, h) => bcrypt.compare(p, h);
export const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12);

// The clinic chose simple passwords (e.g. date of birth), so there are no length or character rules: only "not empty".
// Brute-force protection stays in the login route (account lock after 5 failures + per-IP limit).
export function passwordProblem(p) {
  if (typeof p !== 'string' || p.length < 1) return 'กรุณากรอกรหัสผ่าน';
  if (p.length > 200) return 'รหัสผ่านยาวเกินไป';
  return null;
}

export const clientIp = async () => ((await headers()).get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  await sql`INSERT INTO sessions (id, user_id) VALUES (${sha(token)}, ${userId})`;
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: prod, sameSite: 'lax', path: '/', maxAge: MAX_MS / 1000 });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await sql`DELETE FROM sessions WHERE id = ${sha(t)}`;
  jar.delete(COOKIE);
}

// Returns the signed-in user or null. Checks idle/absolute expiry and that the account is still active.
export async function getUser() {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [r] = await sql`
    SELECT s.id AS sid, s.created_at, s.last_seen, u.id, u.username, u.name, u.role, u.doctor_id, u.staff_name, u.must_change,
      (SELECT d->>'n' FROM master, jsonb_array_elements(value) d WHERE key = 'doctors' AND d->>'id' = u.doctor_id) AS doctor_name,
      (SELECT d->>'chief' = 'true' FROM master, jsonb_array_elements(value) d WHERE key = 'doctors' AND d->>'id' = u.doctor_id) AS chief
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = ${sha(t)} AND u.active`;
  if (!r) return null;
  const now = Date.now();
  if (now - new Date(r.last_seen) > IDLE_MS || now - new Date(r.created_at) > MAX_MS) {
    await sql`DELETE FROM sessions WHERE id = ${r.sid}`;
    return null;
  }
  if (now - new Date(r.last_seen) > 60_000) await sql`UPDATE sessions SET last_seen = now() WHERE id = ${r.sid}`;
  return { id: r.id, username: r.username, name: r.name, role: r.role, doctor_id: r.doctor_id, staff_name: r.staff_name, must_change: r.must_change, person: r.role === 'or' ? r.staff_name : r.doctor_name, chief: r.role === 'doctor' && !!r.chief };
}

export async function audit(user, action, caseId = null, detail = null) {
  try {
    await sql`INSERT INTO audit_log (user_id, username, action, case_id, ip, detail)
              VALUES (${user?.id ?? null}, ${user?.username ?? null}, ${action}, ${caseId}, ${await clientIp()}, ${detail})`;
  } catch (e) { console.error('audit failed', e.message); }
}
