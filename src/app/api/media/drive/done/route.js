import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { encrypt, decrypt } from '@/lib/crypto';
import { room } from '@/lib/media';
import { driveOn, caseFolder, info, head } from '@/lib/drive';
import { sniff } from '@/lib/sniff';

// Step 2: the browser says "uploaded". Never trust that: check in Drive that the file is in this case's folder and really is an image or video.
export const POST = guard(['doctor'], async (req, _c, user) => {
  if (!driveOn()) return fail(503, 'ยังไม่ได้เปิดใช้ Google Drive');
  const { caseId, fileId, name } = await req.json();
  const [c] = await sql`SELECT id, owner, case_date FROM cases WHERE id = ${String(caseId)}`;
  if (!c || c.owner !== user.doctor_id) return fail(404, 'ไม่พบเคส');
  const f = await info(String(fileId));
  const folder = await caseFolder(c.id, c.case_date);
  if (!f || f.trashed || !f.parents?.includes(folder)) return fail(400, 'ไม่พบไฟล์ในโฟลเดอร์ของเคส');
  const b = await head(f.id);
  const mime = b && sniff(b);
  if (!mime) return fail(415, 'ไฟล์ไม่ใช่ภาพหรือวิดีโอที่รองรับ');
  await room(c.id, mime);
  const mine = await sql`SELECT data FROM media WHERE case_id = ${c.id}`; // at most 20 rows; one Drive file must not be registered twice (deleting one would trash the other)
  if (mine.some((r) => decrypt(r.data).toString() === 'DRIVE:' + f.id)) return fail(409, 'ไฟล์นี้ถูกเพิ่มแล้ว');
  const [m] = await sql`INSERT INTO media (case_id, name, mime, data) VALUES (${c.id}, ${String(name || 'file').slice(0, 120)}, ${mime}, ${encrypt(Buffer.from('DRIVE:' + f.id))}) RETURNING id`;
  await audit(user, 'media.upload', c.id);
  return json({ id: m.id, url: '/api/media/' + m.id, n: String(name || 'file').slice(0, 120) });
});
