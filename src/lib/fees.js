import { sql } from './db';
import { decJson } from './crypto';
import { padLists } from './rbac';

// Hand fee ("ค่ามือ") per time for each OR position (same index as the position list), plus who may read the monthly summary.
// Stored in master under key 'fees' (getMaster leaves it out so staff never receive the rates).
export const N_POS = 10;
export const FEE_ROLES = ['doctor', 'ceo', 'coo']; // the only roles the admin may pick as viewers
export async function getFees() {
  const [r] = await sql`SELECT value FROM master WHERE key = 'fees'`;
  const v = r?.value || {};
  return { rates: Array.from({ length: N_POS }, (_, i) => Number(v.rates?.[i]) || 0), viewers: Array.isArray(v.viewers) ? v.viewers : [] };
}
export const canSeeFees = (u, f) => u.role === 'ad' || (FEE_ROLES.includes(u.role) && f.viewers.includes(u.id));

// One person counts once per case per position. Only cases whose OR record was sent, and not cancelled, are counted.
export async function monthSummary(month, rates) {
  const first = month + '-01';
  const rows = await sql`SELECT doc FROM cases WHERE NOT is_void AND case_date >= ${first}::date AND case_date < (${first}::date + interval '1 month')`;
  const by = new Map();
  let counted = 0, waiting = 0;
  for (const r of rows) {
    const d = decJson(r.doc);
    if (!d.or?.sent) { waiting++; continue; }
    counted++;
    padLists(d.or.p || []).forEach((list, i) => {
      for (const n of new Set((list || []).map((x) => String(x?.n || '').trim()).filter(Boolean))) {
        const p = by.get(n) || { n, c: Array(N_POS).fill(0) };
        p.c[i]++;
        by.set(n, p);
      }
    });
  }
  const people = [...by.values()].sort((a, b) => a.n.localeCompare(b.n, 'th')).map((p) => ({ ...p, a: p.c.map((k, i) => k * rates[i]), t: p.c.reduce((s, k, i) => s + k * rates[i], 0) }));
  return { month, rates, people, total: people.reduce((s, p) => s + p.t, 0), counted, waiting };
}
