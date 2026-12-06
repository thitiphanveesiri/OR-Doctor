import { sql } from '@/lib/db';
import { guard, fail, json } from '@/lib/api';
import { audit } from '@/lib/auth';
import { decrypt } from '@/lib/crypto';

const UUID = /^[0-9a-f-]{36}$/;
const find = async (id) => (UUID.test(id) ? (await sql`SELECT m.*, c.owner FROM media m JOIN cases c ON c.id = m.case_id WHERE m.id = ${id}`)[0] : null);

export const GET = guard(['doctor', 'ex'], async (_req, { params }, user) => {
  const m = await find(params.id);
  if (!m || (user.role === 'doctor' && m.owner !== user.doctor_id)) return fail(404, 'ไม่พบไฟล์');
  await audit(user, 'media.view', m.case_id);
  return new Response(decrypt(m.data), { headers: { 'Content-Type': m.mime, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" } });
});

export const DELETE = guard(['doctor'], async (_req, { params }, user) => {
  const m = await find(params.id);
  if (!m || m.owner !== user.doctor_id) return fail(404, 'ไม่พบไฟล์');
  await sql`DELETE FROM media WHERE id = ${m.id}`;
  await audit(user, 'media.delete', m.case_id);
  return json({ ok: true });
});
