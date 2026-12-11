import { z } from 'zod';
import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit, hashPassword, passwordProblem } from '@/lib/auth';
import { totpOn, totpOff } from '@/lib/totp';

const edit = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),
  name: z.string().trim().min(1).max(80),
  role: z.enum(['doctor', 'or', 'ex', 'coo', 'ceo', 'ad']),
  doctor_id: z.string().max(40).nullish(),
  staff_name: z.string().max(80).nullish(),
});
const UUID = /^[0-9a-f-]{36}$/;
export const PATCH = guard(['ad'], async (req, { params }, user) => {
  const b = await req.json().catch(() => ({}));
  if (!UUID.test(params.id)) return fail(404, 'ไม่พบผู้ใช้');
  const [t] = await sql`SELECT username, role FROM users WHERE id = ${params.id}`;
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
  if (b.action === 'edit') { // change name, username, role and the doctor/OR link; the user must log in again
    const p = edit.safeParse(b);
    if (!p.success) return fail(400, 'ข้อมูลไม่ถูกต้อง (ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ความยาว 3-40)');
    const d = p.data;
    if (params.id === user.id && d.role !== t.role) return fail(400, 'เปลี่ยนบทบาทตัวเองไม่ได้');
    const [{ value: doctors }] = await sql`SELECT value FROM master WHERE key = 'doctors'`;
    const [{ value: staff }] = await sql`SELECT value FROM master WHERE key = 'staff'`;
    if (d.role === 'doctor' && !doctors.some((x) => x.id === d.doctor_id)) return fail(400, 'เลือกแพทย์จากรายชื่อแพทย์ในระบบ');
    if (d.role === 'or' && !staff.some((x) => x.n === d.staff_name)) return fail(400, 'เลือกชื่อจากรายชื่อทีม OR ในระบบ');
    try {
      await sql`UPDATE users SET username = ${d.username}, name = ${d.name}, role = ${d.role}, doctor_id = ${d.role === 'doctor' ? d.doctor_id : null}, staff_name = ${d.role === 'or' ? d.staff_name : null} WHERE id = ${params.id}`;
    } catch (e) { if (e.code === '23505') return fail(409, 'ชื่อผู้ใช้นี้มีแล้ว'); throw e; }
    await sql`DELETE FROM sessions WHERE user_id = ${params.id} AND ${params.id !== user.id}`;
    await audit(user, 'user.edit', null, `${t.username} → ${d.username} (${d.role})`);
    return json({ ok: true });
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
