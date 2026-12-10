import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit, hashPassword, passwordProblem } from '@/lib/auth';
import { totpOn, totpOff } from '@/lib/totp';

const UUID = /^[0-9a-f-]{36}$/;
export const PATCH = guard(['ad'], async (req, { params }, user) => {
  const b = await req.json().catch(() => ({}));
  if (!UUID.test(params.id)) return fail(404, 'ไม่พบผู้ใช้');
  const [t] = await sql`SELECT username FROM users WHERE id = ${params.id}`;
  if (!t) return fail(404, 'ไม่พบผู้ใช้');
  if (b.action === 'setpw') { // only an admin can set or change any password, including their own
    const pw = String(b.password || ''), bad = passwordProblem(pw, t.username);
    if (bad) return fail(400, bad);
    await sql`UPDATE users SET password_hash = ${await hashPassword(pw)}, failed = 0, locked_until = NULL WHERE id = ${params.id}`;
    await sql`DELETE FROM sessions WHERE user_id = ${params.id} AND ${params.id !== user.id}`;
    await audit(user, 'user.setpw', null, t.username);
    return json({ ok: true });
  }
  if (b.action === 'tfa') { // turn 2-step login on (returns the secret once, to type into an authenticator app) or off
    if (!b.value) { await totpOff(params.id); await audit(user, 'user.tfa.off', null, t.username); return json({ ok: true }); }
    const secret = await totpOn(params.id);
    await audit(user, 'user.tfa.on', null, t.username);
    return json({ ok: true, secret, uri: `otpauth://totp/BEQ%20D%26R:${encodeURIComponent(t.username)}?secret=${secret}&issuer=BEQ%20D%26R` });
  }
  if (params.id === user.id) return fail(400, 'ปิดบัญชีตัวเองไม่ได้');
  if (b.action === 'active') {
    await sql`UPDATE users SET active = ${!!b.value} WHERE id = ${params.id}`;
    if (!b.value) await sql`DELETE FROM sessions WHERE user_id = ${params.id}`;
    await audit(user, b.value ? 'user.enable' : 'user.disable', null, t.username);
    return json({ ok: true });
  }
  return fail(400, 'ไม่รู้จักคำสั่ง');
});
