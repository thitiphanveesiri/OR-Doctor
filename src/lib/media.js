import { sql } from '@/lib/db';
import { httpError } from '@/lib/api';
import { encrypt, decrypt } from '@/lib/crypto';

const IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/heic', 'image/bmp', 'image/tiff'];
export const IMG_MAX_MB = 30; // originals are stored untouched, so allow big phone photos
export const PART = 'application/x-part'; // pieces of a big upload (the server accepts ~4.5 MB per request); the file's own row lists them
export const TYPES = { ...Object.fromEntries(IMG.map((t) => [t, IMG_MAX_MB])), 'video/mp4': 500, 'video/quicktime': 500, 'video/webm': 500 }; // max MB per file
export const MAX_VIDEOS = 3;

// Throws 400 when the case already holds the maximum number of files (20) or videos (3)
export async function room(caseId, mime) {
  const [{ n, v }] = await sql`SELECT count(*)::int AS n, count(*) FILTER (WHERE mime LIKE 'video/%')::int AS v FROM media WHERE case_id = ${caseId} AND mime <> ${PART}`;
  if (n >= 20) throw httpError(400, 'เกินจำนวนไฟล์สูงสุด');
  if (mime.startsWith('video/') && v >= MAX_VIDEOS) throw httpError(400, `วิดีโอได้สูงสุด ${MAX_VIDEOS} คลิป`);
}

// A big image is stored as PART rows plus one normal row whose bytes read "PARTS:<id>,<id>,..." (same marker idea as "DRIVE:").
export const partIds = (buf) => (buf.subarray(0, 6).toString() === 'PARTS:' ? buf.subarray(6).toString().split(',') : null);
export async function joinParts(caseId, ids) {
  const rows = await sql`SELECT id, data FROM media WHERE case_id = ${caseId} AND mime = ${PART} AND id = ANY(${ids}::uuid[])`;
  const by = new Map(rows.map((r) => [r.id, r.data]));
  return Buffer.concat(ids.map((i) => decrypt(by.get(i))));
}
// shortcut: pieces of an upload that never finished stay in the table (nothing lists them); add a nightly clean-up if that ever adds up
export const savePart = (caseId, up, i, buf) => sql`INSERT INTO media (case_id, name, mime, data) VALUES (${caseId}, ${up + ':' + i}, ${PART}, ${encrypt(buf)})`;
