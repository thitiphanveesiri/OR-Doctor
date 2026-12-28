import { sql } from '@/lib/db';
import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { encJson, decJson, hnHash } from '@/lib/crypto';
import { newCase, validCore, dateOk } from '@/lib/rbac';
import { listCases, pollMark, addTech } from '@/lib/cases';

// The administrator picks test cases to delete from this list. It carries no patient data.
// shortcut: decrypts every case on each load, page it if the table reaches thousands.
const adminList = async () => (await sql`SELECT id, owner, doc FROM cases ORDER BY id DESC`).map((r) => {
  const d = decJson(r.doc);
  return { id: r.id, owner: r.owner, date: d.date, created: d.created, by: String(d.log?.[0] || '').split(' · ')[1] || '', state: d.void ? 'ยกเลิกแล้ว' : d.final ? 'ปิดรายงานแล้ว' : 'ยังไม่ปิด' };
});

export const GET = guard(['doctor', 'or', 'ex', 'coo', 'ceo', 'ad'], async (req, _c, user) => {
  if (user.role === 'ad') return json({ list: await adminList() });
  const since = new Date(new URL(req.url).searchParams.get('since') || NaN);
  const at = await pollMark();
  const cases = await listCases(user, Number.isNaN(since.getTime()) ? null : since, new URL(req.url).searchParams.get('all') === '1');
  return json({ cases, at, build: process.env.VERCEL_GIT_COMMIT_SHA || 'dev' }); // the app compares this to tell the person a newer version is live
});

export const POST = guard(['doctor'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  const doc = validCore(b.doc) ? newCase(user, b.doc) : null;
  if (!doc) return fail(400, 'ข้อมูลไม่ถูกต้อง');
  if (!dateOk(doc.date)) return fail(400, 'วันทำหัตถการย้อนหลังได้ไม่เกิน 2 วัน และใส่วันล่วงหน้าไม่ได้');
  const [{ n }] = await sql`SELECT nextval('case_seq')::int AS n`;
  doc.id = 'C-' + String(n).padStart(4, '0');
  try {
    await sql`INSERT INTO cases (id, owner, case_date, hn_hash, doc, updated_by)
              VALUES (${doc.id}, ${doc.owner}, ${doc.date}, ${hnHash(doc.hn)}, ${encJson(doc)}, ${user.username})`;
  } catch (e) {
    if (e.code === '23505') return fail(409, 'มีเคสที่ใช้ HN และวันทำหัตถการนี้อยู่แล้ว (อาจเป็นของแพทย์ท่านอื่น)');
    throw e;
  }
  await addTech(doc.proc);
  await audit(user, 'case.create', doc.id);
  return json({ v: 1, doc });
});
