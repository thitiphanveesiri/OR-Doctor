import { sql } from '@/lib/db';
import { httpError } from '@/lib/api';

export const TYPES = { 'image/jpeg': 15, 'image/png': 15, 'image/webp': 15, 'video/mp4': 500, 'video/quicktime': 500, 'video/webm': 500 }; // max MB per file
export const MAX_VIDEOS = 3;

// Throws 400 when the case already holds the maximum number of files (20) or videos (3)
export async function room(caseId, mime) {
  const [{ n, v }] = await sql`SELECT count(*)::int AS n, count(*) FILTER (WHERE mime LIKE 'video/%')::int AS v FROM media WHERE case_id = ${caseId}`;
  if (n >= 20) throw httpError(400, 'เกินจำนวนไฟล์สูงสุด');
  if (mime.startsWith('video/') && v >= MAX_VIDEOS) throw httpError(400, `วิดีโอได้สูงสุด ${MAX_VIDEOS} คลิป`);
}
