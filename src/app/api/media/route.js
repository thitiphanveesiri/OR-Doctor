import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { encrypt } from '@/lib/crypto';
import { sniff } from '@/lib/sniff';

const MAX = 4 * 1024 * 1024; // Vercel request bodies are limited to ~4.5 MB; the browser shrinks images first. Videos are not shrunk, so a clip must fit in 4 MB
const MAX_VIDEOS = 3;
export const POST = guard(['doctor'], async (req, _c, user) => {
  const caseId = new URL(req.url).searchParams.get('case') || '';
  const [c] = await sql`SELECT id, owner FROM cases WHERE id = ${caseId}`;
  if (!c || c.owner !== user.doctor_id) return fail(404, 'ไม่พบเคส');
  const buf = Buffer.from(await req.arrayBuffer());
  if (!buf.length || buf.length > MAX) return fail(413, 'ไฟล์ใหญ่เกินกำหนด');
  const mime = sniff(buf); // trust the bytes, not the header
  if (!mime) return fail(415, 'รองรับเฉพาะภาพ JPG, PNG, WebP หรือวิดีโอ MP4, MOV, WebM');
  const name = decodeURIComponent(req.headers.get('x-filename') || 'image').slice(0, 120);
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM media WHERE case_id = ${c.id}`;
  if (n >= 20) return fail(400, 'เกินจำนวนไฟล์สูงสุด');
  if (mime.startsWith('video/')) {
    const [{ v }] = await sql`SELECT count(*)::int AS v FROM media WHERE case_id = ${c.id} AND mime LIKE 'video/%'`;
    if (v >= MAX_VIDEOS) return fail(400, `วิดีโอได้สูงสุด ${MAX_VIDEOS} คลิป`);
  }
  const [m] = await sql`INSERT INTO media (case_id, name, mime, data) VALUES (${c.id}, ${name}, ${mime}, ${encrypt(buf)}) RETURNING id`;
  await audit(user, 'media.upload', c.id);
  return json({ id: m.id, url: '/api/media/' + m.id, n: name });
});
