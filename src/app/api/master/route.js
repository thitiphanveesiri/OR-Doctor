import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';

const KEYS = ['doctors', 'staff', 'sales', 'types', 'punch', 'impl'];
export const PUT = guard(['ad'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  for (const k of KEYS) {
    const v = b[k];
    if (!Array.isArray(v) || v.length > 200 || JSON.stringify(v).length > 50_000) return fail(400, 'ข้อมูลไม่ถูกต้อง: ' + k);
    if (v.some((x) => typeof x?.n !== 'string' || !x.n.trim() || x.n.length > 80)) return fail(400, 'ชื่อไม่ถูกต้อง: ' + k);
  }
  if ([...b.staff, ...b.doctors].some((x) => x.pos != null && !(Array.isArray(x.pos) && x.pos.every((n) => Number.isInteger(n) && n >= 0 && n < 10)))) return fail(400, 'ตำแหน่งไม่ถูกต้อง');
  for (const k of KEYS) await sql`INSERT INTO master (key, value) VALUES (${k}, ${sql.json(b[k])}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  if (b.techs !== undefined) { // the planting-technique suggestions, admin-managed
    const t = b.techs;
    if (!Array.isArray(t) || t.length > 300 || t.some((x) => typeof x !== 'string' || !x.trim() || x.length > 120)) return fail(400, 'รายการเทคนิคไม่ถูกต้อง');
    await sql`INSERT INTO master (key, value) VALUES ('techs', ${sql.json(t.map((x) => x.trim()))}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  }
  await audit(user, 'master.update');
  return json({ ok: true });
});
