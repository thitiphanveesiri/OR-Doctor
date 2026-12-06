import { sql } from '@/lib/db';
import { guard, fail, json } from '@/lib/api';
import { audit } from '@/lib/auth';
import { decrypt } from '@/lib/crypto';
import { parseRange } from '@/lib/range';
import { open, trash } from '@/lib/drive';

// A row whose bytes start with "DRIVE:" holds the Drive file id instead of the file itself. shortcut: marker instead of a column, to avoid a database migration; add a column when migrations are approved.
const driveId = (buf) => (buf.subarray(0, 6).toString() === 'DRIVE:' ? buf.subarray(6).toString() : null);

const UUID = /^[0-9a-f-]{36}$/;
const find = async (id) => (UUID.test(id) ? (await sql`SELECT m.*, c.owner FROM media m JOIN cases c ON c.id = m.case_id WHERE m.id = ${id}`)[0] : null);

export const GET = guard(['doctor', 'ex', 'coo', 'ceo'], async (req, { params }, user) => {
  const m = await find(params.id);
  if (!m || (user.role === 'doctor' && m.owner !== user.doctor_id)) return fail(404, 'ไม่พบไฟล์');
  await audit(user, 'media.view', m.case_id);
  const buf = decrypt(m.data), did = driveId(buf);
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
  if (!m || m.owner !== user.doctor_id) return fail(404, 'ไม่พบไฟล์');
  const did = driveId(decrypt(m.data));
  await sql`DELETE FROM media WHERE id = ${m.id}`;
  if (did) await trash(did).catch((e) => console.error('drive trash failed', e));
  await audit(user, 'media.delete', m.case_id);
  return json({ ok: true });
});
