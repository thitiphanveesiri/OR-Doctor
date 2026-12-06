import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { driveOn, caseFolder, startUpload } from '@/lib/drive';
import { TYPES, room } from '@/lib/media';

// Step 1: the doctor asks to upload; we check the case and limits, then hand back a one-time Google address.
export const POST = guard(['doctor'], async (req, _c, user) => {
  if (!driveOn()) return fail(503, 'ยังไม่ได้เปิดใช้ Google Drive');
  const { caseId, name, type, size } = await req.json();
  const [c] = await sql`SELECT id, owner, case_date FROM cases WHERE id = ${String(caseId)}`;
  if (!c || c.owner !== user.doctor_id) return fail(404, 'ไม่พบเคส');
  const maxMb = TYPES[type];
  if (!maxMb) return fail(415, 'รองรับเฉพาะภาพ JPG, PNG, WebP หรือวิดีโอ MP4, MOV, WebM');
  if (!(size > 0) || size > maxMb * 1048576) return fail(413, `ไฟล์ใหญ่เกิน ${maxMb} MB`);
  await room(c.id, type);
  const folder = await caseFolder(c.id, c.case_date);
  const session = await startUpload({ folder, name: String(name).slice(0, 120), mime: type, size, origin: new URL(req.url).origin });
  return json({ session, folder });
});
