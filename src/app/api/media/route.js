import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { encrypt } from '@/lib/crypto';
import { sniff } from '@/lib/sniff';
import { editableCase } from '@/lib/cases';
import { TYPES, PART, room, savePart, joinParts } from '@/lib/media';

const fname = (req) => { try { return decodeURIComponent(req.headers.get('x-filename') || 'image').slice(0, 120); } catch { return 'image'; } }; // a broken %-escape must not become a 500
const MAX = 4 * 1024 * 1024; // Vercel request bodies are limited to ~4.5 MB; the browser shrinks images first. Videos are not shrunk, so a clip must fit in 4 MB
const MAX_VIDEOS = 3;
export const POST = guard(['doctor'], async (req, _c, user) => {
  const caseId = new URL(req.url).searchParams.get('case') || '';
  const c = await editableCase(user, caseId);
  if (!c) return fail(404, 'ไม่พบเคส');
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX) return fail(413, 'ไฟล์ใหญ่เกินกำหนด');
  const q = new URL(req.url).searchParams, up = q.get('up'), i = +q.get('i'), of = +q.get('of');
  if (up) { // one piece of a big image; the last piece joins them into one file
    if (!/^[0-9a-f-]{36}$/.test(up) || !Number.isInteger(i) || !Number.isInteger(of) || of < 2 || of > 12 || i < 0 || i >= of) return fail(400, 'ข้อมูลไม่ถูกต้อง');
    await savePart(c.id, up, i, buf);
    if (i < of - 1) return json({ part: i });
    const rows = await sql`SELECT id, name, length(data) AS len FROM media WHERE case_id = ${c.id} AND mime = ${PART} AND name LIKE ${up + ':%'}`;
    const ids = Array.from({ length: of }, (_, k) => rows.find((r) => r.name === up + ':' + k)?.id);
    if (ids.some((x) => !x)) return fail(400, 'ส่งไฟล์ไม่ครบ ลองอัปโหลดใหม่');
    const whole = await joinParts(c.id, ids);
    const mime = sniff(whole);
    if (!mime?.startsWith('image/')) return fail(415, 'รองรับเฉพาะภาพ JPG, PNG, WebP, GIF, AVIF, HEIC, BMP, TIFF');
    if (whole.length > TYPES[mime] * 1048576) return fail(413, `ไฟล์ใหญ่เกิน ${TYPES[mime]} MB`);
    await room(c.id, mime);
    const nm = fname(req);
    const [m] = await sql`INSERT INTO media (case_id, name, mime, data) VALUES (${c.id}, ${nm}, ${mime}, ${encrypt(Buffer.from('PARTS:' + ids.join(',')))}) RETURNING id`;
    await audit(user, 'media.upload', c.id);
    return json({ id: m.id, url: '/api/media/' + m.id, n: nm });
  }
  const mime = sniff(buf); // trust the bytes, not the header
  if (!mime) return fail(415, 'รองรับเฉพาะภาพ JPG, PNG, WebP, GIF, AVIF, HEIC, BMP, TIFF หรือวิดีโอ MP4, MOV, WebM');
  const name = fname(req);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM media WHERE case_id = ${c.id} AND mime <> ${PART}`;
  if (n >= 20) return fail(400, 'เกินจำนวนไฟล์สูงสุด');
  if (mime.startsWith('video/')) {
    const [{ v }] = await sql`SELECT count(*)::int AS v FROM media WHERE case_id = ${c.id} AND mime LIKE 'video/%'`;
    if (v >= MAX_VIDEOS) return fail(400, `วิดีโอได้สูงสุด ${MAX_VIDEOS} คลิป`);
  }
  const [m] = await sql`INSERT INTO media (case_id, name, mime, data) VALUES (${c.id}, ${name}, ${mime}, ${encrypt(buf)}) RETURNING id`;
  await audit(user, 'media.upload', c.id);
  return json({ id: m.id, url: '/api/media/' + m.id, n: name });
});
