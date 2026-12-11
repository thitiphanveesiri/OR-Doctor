import { sql } from '@/lib/db';
import { guard, fail, json } from '@/lib/api';
import { audit } from '@/lib/auth';
import { decrypt } from '@/lib/crypto';
import { parseRange } from '@/lib/range';
import { open, trash, driveId } from '@/lib/drive';
import { editableCase, caseDoc } from '@/lib/cases';
import { canRead } from '@/lib/rbac';
import { PART, partIds, joinParts } from '@/lib/media';


const UUID = /^[0-9a-f-]{36}$/;
const find = async (id) => (UUID.test(id) ? (await sql`SELECT * FROM media WHERE id = ${id}`)[0] : null);

export const GET = guard(['doctor', 'or', 'ex', 'coo', 'ceo', 'ad'], async (req, { params }, user) => {
  const m = await find(params.id);
  const c = m && m.mime !== PART && (await caseDoc(m.case_id));
  if (!c || user.role === 'or' || !canRead(user, c)) return fail(404, 'ไม่พบไฟล์'); // photos belong to the doctor record
  await audit(user, 'media.view', m.case_id);
  let buf = decrypt(m.data);
  const pid = partIds(buf);
  if (pid) buf = await joinParts(m.case_id, pid);
  const did = driveId(buf);
  if (did) {
    const g = await open(did, req.headers.get('range'));
    if (!g.ok && g.status !== 206) return fail(g.status === 416 ? 416 : 502, 'เปิดไฟล์ไม่สำเร็จ');
    const out = { 'Content-Type': m.mime, 'Accept-Ranges': 'bytes', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" };
    for (const k of ['content-length', 'content-range']) if (g.headers.get(k)) out[k] = g.headers.get(k);
    return new Response(g.body, { status: g.status, headers: out });
  }
  const r = parseRange(req.headers.get('range'), buf.length); // iOS Safari will not play video without Range support
  const h = { 'Content-Type': m.mime, 'Accept-Ranges': 'bytes', 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" };
  if (r === 'bad') return new Response(null, { status: 416, headers: { ...h, 'Content-Range': `bytes */${buf.length}` } });
  if (r) return new Response(buf.subarray(r.start, r.end + 1), { status: 206, headers: { ...h, 'Content-Range': `bytes ${r.start}-${r.end}/${buf.length}`, 'Content-Length': String(r.end - r.start + 1) } });
  return new Response(buf, { headers: h });
});

export const DELETE = guard(['doctor'], async (_req, { params }, user) => {
  const m = await find(params.id);
  if (!m || m.mime === PART || !(await editableCase(user, m.case_id))) return fail(404, 'ไม่พบไฟล์');
  const raw = decrypt(m.data), did = driveId(raw), pid = partIds(raw);
  await sql`DELETE FROM media WHERE id = ${m.id}`;
  if (pid) await sql`DELETE FROM media WHERE case_id = ${m.case_id} AND mime = ${PART} AND id = ANY(${pid}::uuid[])`;
  if (did) await trash(did).catch((e) => console.error('drive trash failed', e));
  await audit(user, 'media.delete', m.case_id);
  return json({ ok: true });
});
