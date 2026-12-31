import { sql } from '@/lib/db';
import { decJson } from '@/lib/crypto';
import { slaOf, byDoctor, wallNow, isoDay } from '@/lib/slarules';

export { wallNow, isoDay };
// Cached SLA answers (see the route); the manual-deduction route clears it.
export const HIT = new Map();
// Manual deductions the administrator set per case, kept in master 'sla_adj' = { caseId: { pts: 0.5 | 1, note, by, at } } (getMaster leaves it out)
export const getAdj = async () => (await sql`SELECT value FROM master WHERE key = 'sla_adj'`)[0]?.value || {};

// Reads cases of the date range; returns only SLA facts (no patient name / HN), so admin can see it without seeing clinic data.
export async function slaReport(from, to, withAlerts, now = wallNow()) {
  const docs = (await sql`SELECT id, owner, to_char(case_date, 'YYYY-MM-DD') AS date, doc FROM cases WHERE NOT is_void AND case_date >= ${from}::date AND case_date <= ${to}::date ORDER BY case_date DESC, id DESC`);
  const names = new Map(((await sql`SELECT value FROM master WHERE key = 'doctors'`)[0]?.value || []).map((d) => [d.id, d.n]));
  const adj = await getAdj();
  const rows = docs.map((r) => { const d = decJson(r.doc), x = slaOf({ ...d, id: r.id, owner: r.owner, date: r.date }, now), a = adj[r.id] || null; return { ...x, pts: x.pts + (a?.pts || 0), adj: a, name: names.get(r.owner) || 'ไม่ทราบ' }; });
  const out = { now, from, to, rows, doctors: byDoctor(rows) };
  if (withAlerts) {
    const y = isoDay(now - 864e5), t = isoDay(now);
    out.alerts = { yesterday: { date: y, rows: rows.filter((r) => r.date === y) }, today: { date: t, rows: rows.filter((r) => r.date === t) } };
  }
  return out;
}
