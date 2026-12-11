import { sql } from '@/lib/db';
import { json, fail, sameOrigin } from '@/lib/api';
import { totpSecret, checkCode } from '@/lib/totp';
import { checkPassword, createSession, audit, clientIp, DUMMY_HASH } from '@/lib/auth';

export async function POST(req) {
  try {
    return await login(req);
  } catch (e) {
    console.error('login failed', e);
    // Say which part is missing without leaking details: lets the person who deploys fix the setup
    const why = !process.env.DATABASE_URL ? 'ยังไม่ได้ตั้งค่า DATABASE_URL' : !process.env.APP_SECRET ? 'ยังไม่ได้ตั้งค่า APP_SECRET' : /relation .* does not exist/.test(e?.message) ? 'ฐานข้อมูลยังไม่มีตาราง (ต้องรัน db:init)' : 'เชื่อมต่อฐานข้อมูลไม่ได้';
    return fail(503, 'ระบบขัดข้อง: ' + why);
  }
}

async function login(req) {
  if (!sameOrigin(req)) return fail(403, 'forbidden');
  const b = await req.json().catch(() => ({}));
  const username = String(b.username || '').trim().toLowerCase().slice(0, 80);
  const password = String(b.password || '').slice(0, 200);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM audit_log WHERE action = 'login.fail' AND ip = ${await clientIp()} AND at > now() - interval '15 minutes'`;
  if (n >= 30) return fail(429, 'ลองผิดหลายครั้งเกินไป กรุณารอ 15 นาที');
  const [u] = await sql`SELECT * FROM users WHERE username = ${username}`;
  if (u?.locked_until && new Date(u.locked_until) > new Date()) {
    await checkPassword(password, DUMMY_HASH);
    return fail(429, 'บัญชีถูกล็อกชั่วคราว กรุณารอ 15 นาที');
  }
  const ok = await checkPassword(password, u?.password_hash || DUMMY_HASH); // same cost whether or not the user exists
  if (!u || !u.active || !ok) {
    if (u) await sql`UPDATE users SET failed = failed + 1, locked_until = CASE WHEN failed + 1 >= 5 THEN now() + interval '15 minutes' ELSE locked_until END WHERE id = ${u.id}`;
    await audit(null, 'login.fail', null, username);
    return fail(401, 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }
  const tfa = await totpSecret(u.id);
  if (tfa) { // password is right, now the 6-digit code
    const code = String(b.code || '').trim();
    if (!code) return json({ need2fa: true }, 401);
    if (!checkCode(tfa, code)) {
      await sql`UPDATE users SET failed = failed + 1, locked_until = CASE WHEN failed + 1 >= 5 THEN now() + interval '15 minutes' ELSE locked_until END WHERE id = ${u.id}`;
      await audit(null, 'login.fail', null, username + ' (รหัส 2 ขั้น)');
      return json({ need2fa: true, error: 'รหัส 6 หลักไม่ถูกต้อง' }, 401);
    }
  }
  await sql`UPDATE users SET failed = 0, locked_until = NULL, last_login = now() WHERE id = ${u.id}`;
  await sql`DELETE FROM audit_log WHERE at < now() - interval '2 years'`; // keep two years of history
  await sql`DELETE FROM sessions WHERE user_id = ${u.id} AND last_seen < now() - interval '30 days'`;
  await createSession(u.id);
  await audit(u, 'login.ok');
  return json({ ok: true, mustChange: u.must_change });
}
