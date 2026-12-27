import { sql } from '@/lib/db';
import { decJson } from '@/lib/crypto';
import { slaOf, byDoctor, wallNow, isoDay } from '@/lib/slarules';

export { wallNow, isoDay };

// Reads cases of the date range; returns only SLA facts (no patient name / HN), so admin can see it without seeing clinic data.
export async function slaReport(from, to, withAlerts, now = wallNow()) {
  const docs = (await sql`SELECT id, owner, to_char(case_date, 'YYYY-MM-DD') AS date, doc FROM cases WHERE NOT is_void AND case_date >= ${from}::date AND case_date <= ${to}::date ORDER BY case_date DESC, id DESC`);
  const names = new Map(((await sql`SELECT value FROM master WHERE key = 'doctors'`)[0]?.value || []).map((d) => [d.id, d.n]));
  const rows = docs.map((r) => { const d = decJson(r.doc); return { ...slaOf({ ...d, id: r.id, owner: r.owner, date: r.date }, now), name: names.get(r.owner) || 'ไม่ทราบ' }; });
  const out = { now, from, to, rows, doctors: byDoctor(rows) };
  if (withAlerts) {
    const y = isoDay(now - 864e5), t = isoDay(now);
    out.alerts = { yesterday: { date: y, rows: rows.filter((r) => r.date === y) }, today: { date: t, rows: rows.filter((r) => r.date === t) } };
  }
  return out;
}
