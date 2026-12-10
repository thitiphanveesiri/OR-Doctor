import { z } from 'zod';
import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit, hashPassword, passwordProblem } from '@/lib/auth';

const body = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/),
  name: z.string().trim().min(1).max(80),
  role: z.enum(['doctor', 'or', 'ex', 'coo', 'ceo', 'ad']),
  doctor_id: z.string().max(40).nullish(),
  staff_name: z.string().max(80).nullish(),
  password: z.string().max(200),
});

export const GET = guard(['ad'], async () => json({ users: await sql`SELECT id, username, name, role, doctor_id, staff_name, active, must_change, last_login, EXISTS (SELECT 1 FROM master m WHERE m.key = 'totp_' || users.id::text) AS tfa FROM users ORDER BY created_at` }));

export const POST = guard(['ad'], async (req, _c, user) => {
  const p = body.safeParse(await req.json().catch(() => ({})));
  if (!p.success) return fail(400, 'ข้อมูลไม่ถูกต้อง (ชื่อผู้ใช้ใช้ a-z 0-9 . _ - ความยาว 3-40)');
  const d = p.data;
  const [{ value: doctors }] = await sql`SELECT value FROM master WHERE key = 'doctors'`;
  const [{ value: staff }] = await sql`SELECT value FROM master WHERE key = 'staff'`;
  if (d.role === 'doctor' && !doctors.some((x) => x.id === d.doctor_id)) return fail(400, 'เลือกแพทย์จากรายชื่อแพทย์ในระบบ');
  if (d.role === 'or' && !staff.some((x) => x.n === d.staff_name)) return fail(400, 'เลือกชื่อจากรายชื่อทีม OR ในระบบ');
  const bad = passwordProblem(d.password, d.username);
  if (bad) return fail(400, bad);
  try {
    await sql`INSERT INTO users (username, name, role, doctor_id, staff_name, password_hash)
              VALUES (${d.username}, ${d.name}, ${d.role}, ${d.role === 'doctor' ? d.doctor_id : null}, ${d.role === 'or' ? d.staff_name : null}, ${await hashPassword(d.password)})`;
  } catch (e) { if (e.code === '23505') return fail(409, 'ชื่อผู้ใช้นี้มีแล้ว'); throw e; }
  await audit(user, 'user.create', null, d.username);
  return json({ ok: true });
});
