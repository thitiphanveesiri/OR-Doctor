import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { getFees, canSeeFees, monthSummary, N_POS, FEE_ROLES } from '@/lib/fees';

// Monthly hand-fee summary: admin and the viewers the admin picked (doctor / CEO / COO accounts only)
export const GET = guard(['ad', 'doctor', 'ceo', 'coo'], async (req, _c, user) => {
  const f = await getFees();
  const q = new URL(req.url).searchParams;
  if (q.get('config')) return user.role === 'ad' ? json(f) : fail(403, 'ไม่มีสิทธิ์');
  if (!canSeeFees(user, f)) return fail(403, 'ไม่มีสิทธิ์ดูข้อมูลนี้');
  const month = q.get('month') || '';
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return fail(400, 'เดือนไม่ถูกต้อง');
  await audit(user, 'fees.view', null, month);
  return json(await monthSummary(month, f.rates));
});

export const PUT = guard(['ad'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  if (!Array.isArray(b.rates) || b.rates.length !== N_POS || b.rates.some((x) => typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 10_000_000)) return fail(400, 'ค่ามือไม่ถูกต้อง (ตัวเลขไม่ติดลบ)');
  if (!Array.isArray(b.viewers) || b.viewers.length > 200 || b.viewers.some((x) => typeof x !== 'string')) return fail(400, 'รายชื่อผู้ดูไม่ถูกต้อง');
  const ok = await sql`SELECT id FROM users WHERE id = ANY(${b.viewers}::uuid[]) AND role = ANY(${FEE_ROLES})`;
  const viewers = ok.map((r) => r.id);
  await sql`INSERT INTO master (key, value) VALUES ('fees', ${sql.json({ rates: b.rates, viewers })}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  await audit(user, 'fees.update', null, `${viewers.length} ผู้ดู`);
  return json({ ok: true, viewers });
});
