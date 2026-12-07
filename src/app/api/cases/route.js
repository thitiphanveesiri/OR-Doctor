import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { encJson, hnHash } from '@/lib/crypto';
import { viewDoc, newCase, validCore } from '@/lib/rbac';
import { listCases, pollMark } from '@/lib/cases';

export const GET = guard(['doctor', 'or', 'ex', 'coo', 'ceo'], async (req, _c, user) => {
  const since = new Date(new URL(req.url).searchParams.get('since') || NaN);
  const at = await pollMark();
  const cases = await listCases(user, Number.isNaN(since.getTime()) ? null : since);
  return json({ cases, at });
});

export const POST = guard(['doctor', 'or'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  const [{ value: doctors }] = await sql`SELECT value FROM master WHERE key = 'doctors'`;
  const doc = validCore(b.doc) ? newCase(user, b.doc, doctors.filter((d) => d.on).map((d) => d.id)) : null;
  if (!doc) return fail(400, 'ข้อมูลไม่ถูกต้อง');
  const [{ n }] = await sql`SELECT nextval('case_seq')::int AS n`;
  doc.id = 'C-' + String(n).padStart(4, '0');
  try {
    await sql`INSERT INTO cases (id, owner, case_date, hn_hash, doc, updated_by)
              VALUES (${doc.id}, ${doc.owner}, ${doc.date}, ${hnHash(doc.hn)}, ${encJson(doc)}, ${user.username})`;
  } catch (e) {
    if (e.code === '23505') return fail(409, 'มีเคสที่ใช้ HN และวันทำหัตถการนี้อยู่แล้ว (อาจเป็นของแพทย์ท่านอื่น)');
    throw e;
  }
  await audit(user, 'case.create', doc.id);
  return json({ v: 1, doc: viewDoc(user, doc) });
});
