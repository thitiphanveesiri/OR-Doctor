import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { decJson, encJson, hnHash, decrypt } from '@/lib/crypto';
import { canRead, applyWrite, validCore, scrub, fixPos, dateOk } from '@/lib/rbac';
import { trash, driveId, driveOn, putReport } from '@/lib/drive';
import { reportHtml } from '@/lib/reporthtml.mjs';
import { after } from 'next/server';
import { addTech } from '@/lib/cases';

// Administrator: read one case (view only; every other write route rejects the admin role)
export const GET = guard(['ad'], async (_req, { params }, user) => {
  const [row] = await sql`SELECT id, owner, doc FROM cases WHERE id = ${params.id}`;
  if (!row) return fail(404, 'ไม่พบเคส');
  await audit(user, 'case.open', row.id);
  return json({ doc: { ...decJson(row.doc), id: row.id, owner: row.owner } });
});

export const PUT = guard(['doctor', 'or'], async (req, { params }, user) => {
  const b = await req.json().catch(() => ({}));
  if (!validCore(b.doc) || !Number.isInteger(b.v)) return fail(400, 'ข้อมูลไม่ถูกต้อง');
  const [row] = await sql`SELECT * FROM cases WHERE id = ${params.id}`;
  const old = row && { ...decJson(row.doc), id: row.id, owner: row.owner };
  if (!old || !canRead(user, old)) return fail(404, 'ไม่พบเคส');
  const conflict = async () => json({ error: 'conflict', v: row.version, doc: scrub(user, old) }, 409);
  if (row.version !== b.v) return conflict();
  const m = await sql`SELECT key, value FROM master WHERE key IN ('staff', 'doctors')`;
  const people = m.flatMap((r) => r.value || []);
  const posOf = Object.fromEntries(people.filter((x) => Array.isArray(x.pos)).map((x) => [x.n, fixPos(x.pos)]));
  const next = applyWrite(user, old, b.doc, posOf);
  if (next.date !== old.date && !dateOk(next.date)) return fail(400, 'วันทำหัตถการย้อนหลังได้ไม่เกิน 2 วัน และใส่วันล่วงหน้าไม่ได้'); // old cases keep their date; only a change is checked
  try {
    const r = await sql`UPDATE cases SET doc = ${encJson(next)}, version = version + 1, case_date = ${next.date}, hn_hash = ${hnHash(next.hn)},
                        is_void = ${!!next.void}, updated_at = now(), updated_by = ${user.username}
                        WHERE id = ${row.id} AND version = ${b.v} RETURNING version`;
    if (!r.length) return conflict();
    if (next.proc !== old.proc) await addTech(next.proc);
    // Drive mode: keep the filled-in report in the case folder (closed cases only; a failure never blocks saving)
    if (driveOn() && next.final && !next.void) after(async () => { try { const t = await sql`SELECT key, value FROM master WHERE key IN ('types', 'doctors')`, M = Object.fromEntries(t.map((x) => [x.key, x.value])); await putReport(row.id, next.date, reportHtml({ ...next, id: row.id }, { doctor: (M.doctors || []).find((d) => d.id === next.owner)?.n || '', types: M.types || [] })); } catch (e) { console.error('drive report failed', row.id, e); } });
    await audit(user, next.void && !old.void ? 'case.void' : next.final && !old.final ? 'case.finalize' : 'case.update', row.id);
    return json({ v: r[0].version, doc: scrub(user, next) });
  } catch (e) {
    if (e.code === '23505') return fail(409, 'มีเคสอื่นใช้ HN และวันทำหัตถการนี้แล้ว');
    throw e;
  }
});

// Permanent removal of a test case, administrator only. Real cases are cancelled ("void"), which keeps their history.
export const DELETE = guard(['ad'], async (_req, { params }, user) => {
  const drive = await sql.begin(async (tx) => {
    const files = await tx`DELETE FROM media WHERE case_id = ${params.id} RETURNING data`;
    const gone = await tx`DELETE FROM cases WHERE id = ${params.id} RETURNING id`;
    return gone.length ? files.map((f) => driveId(decrypt(f.data))).filter(Boolean) : null;
  });
  if (!drive) return fail(404, 'ไม่พบเคส');
  for (const id of drive) await trash(id).catch((e) => console.error('drive trash failed', e));
  await audit(user, 'case.delete', params.id);
  return json({ ok: true });
});
