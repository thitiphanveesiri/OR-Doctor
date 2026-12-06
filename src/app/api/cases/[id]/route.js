import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { decJson, encJson, hnHash } from '@/lib/crypto';
import { canRead, viewDoc, applyWrite, validCore } from '@/lib/rbac';

export const PUT = guard(['doctor', 'or'], async (req, { params }, user) => {
  const b = await req.json().catch(() => ({}));
  if (!validCore(b.doc) || !Number.isInteger(b.v)) return fail(400, 'ข้อมูลไม่ถูกต้อง');
  const [row] = await sql`SELECT * FROM cases WHERE id = ${params.id}`;
  if (!row || !canRead(user, row)) return fail(404, 'ไม่พบเคส');
  const old = { ...decJson(row.doc), id: row.id, owner: row.owner };
  const conflict = async () => json({ error: 'conflict', v: row.version, doc: viewDoc(user, old) }, 409);
  if (row.version !== b.v) return conflict();
  const next = applyWrite(user, old, b.doc);
  try {
    const r = await sql`UPDATE cases SET doc = ${encJson(next)}, version = version + 1, case_date = ${next.date}, hn_hash = ${hnHash(next.hn)},
                        is_void = ${!!next.void}, updated_at = now(), updated_by = ${user.username}
                        WHERE id = ${row.id} AND version = ${b.v} RETURNING version`;
    if (!r.length) return conflict();
    await audit(user, next.void && !old.void ? 'case.void' : next.final && !old.final ? 'case.finalize' : 'case.update', row.id);
    return json({ v: r[0].version, doc: viewDoc(user, next) });
  } catch (e) {
    if (e.code === '23505') return fail(409, 'มีเคสอื่นใช้ HN และวันทำหัตถการนี้แล้ว');
    throw e;
  }
});
