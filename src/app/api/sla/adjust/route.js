import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { getAdj, HIT } from '@/lib/sla';

// Administrator only: deduct 0.5 or 1 point by hand on one case (pts 0 removes it). A reason is required.
export const POST = guard(['ad'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  const note = String(b.note ?? '').trim().slice(0, 200);
  if (![0, 0.5, 1].includes(b.pts)) return fail(400, 'หักได้เฉพาะ 0.5 หรือ 1 แต้ม');
  if (b.pts && !note) return fail(400, 'ใส่เหตุผลที่หัก');
  const [c] = await sql`SELECT id FROM cases WHERE id = ${String(b.id)} AND NOT is_void`;
  if (!c) return fail(404, 'ไม่พบเคส');
  const adj = await getAdj();
  if (b.pts) adj[c.id] = { pts: b.pts, note, by: user.name, at: new Date().toISOString() }; else delete adj[c.id];
  await sql`INSERT INTO master (key, value) VALUES ('sla_adj', ${sql.json(adj)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
  HIT.clear();
  await audit(user, 'sla.adjust', c.id, `${b.pts} ${note}`);
  return json({ ok: true });
});
