import { sql } from './db';
import { decJson } from './crypto';
import { canRead, canWriteDoctor, scrub, fixPos } from './rbac';
import { withHairCounts } from './types';

// Taken before reading, minus a minute, so a save committing at the same moment is picked up by the next poll
export const pollMark = async () => (await sql`SELECT now() - interval '1 minute' AS at`)[0].at.toISOString();

// Opening the app loads only the last 90 days; `all` asks for everything (the "older cases" button).
export async function listCases(user, since, all = false) {
  // Opening the app: last 90 days, plus every case that is still open (not closed, not void) however old, so nothing waiting for someone is hidden.
  // shortcut: reads and decrypts every case to find the open ones; add an is_final column if the table reaches many thousands.
  const rows = user.role === 'ad' ? [] : await sql`SELECT id, owner, version, case_date, is_void, doc FROM cases ${since ? sql`WHERE updated_at > ${since}` : sql``} ORDER BY case_date DESC, id DESC`;
  const cutoff = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  return rows.map((r) => ({ v: r.version, doc: { ...decJson(r.doc), id: r.id, owner: r.owner } })).filter((c) => since || all || c.doc.date >= cutoff || (!c.doc.final && !c.doc.void)).filter((c) => canRead(user, c.doc)).map((c) => ({ v: c.v, doc: scrub(user, c.doc) }));
}

// Techniques typed on a case join a shared suggestion list (master 'techs'), so the next doctor finds them in the box.
export async function addTech(proc) {
  const v = typeof proc === 'string' ? proc.trim().slice(0, 120) : '';
  if (!v) return;
  const [r] = await sql`SELECT value FROM master WHERE key = 'techs'`;
  const list = r?.value || [];
  if (list.length >= 300 || list.some((t) => t.toLowerCase() === v.toLowerCase())) return;
  await sql`INSERT INTO master (key, value) VALUES ('techs', ${sql.json([...list, v])}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
}

export async function getMaster() {
  const rows = await sql`SELECT key, value FROM master`;
  const m = Object.fromEntries(rows.filter((r) => !r.key.startsWith('totp_') && r.key !== 'fees' && r.key !== 'sla_adj').map((r) => [r.key, r.value]));
  const fix = (a) => (a || []).map((x) => (x.pos ? { ...x, pos: fixPos(x.pos) } : x));
  return { ...m, doctors: m.doctors && fix(m.doctors), staff: m.staff && fix(m.staff), types: withHairCounts(m.types) };
}

// The case row if this user may add or remove its files (doctor side only), else null
export async function editableCase(user, id) {
  const [r] = await sql`SELECT id, owner, case_date, doc FROM cases WHERE id = ${String(id)}`;
  return r && canWriteDoctor(user, { ...decJson(r.doc), owner: r.owner }) ? r : null;
}

// The case's stored document (with owner), or null
export async function caseDoc(id) {
  const [r] = await sql`SELECT id, owner, doc FROM cases WHERE id = ${String(id)}`;
  return r ? { ...decJson(r.doc), id: r.id, owner: r.owner } : null;
}
