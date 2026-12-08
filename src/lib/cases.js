import { sql } from './db';
import { decJson } from './crypto';
import { canRead, canEdit } from './rbac';
import { withHairCounts } from './types';

// Taken before reading, minus a minute, so a save committing at the same moment is picked up by the next poll
export const pollMark = async () => (await sql`SELECT now() - interval '1 minute' AS at`)[0].at.toISOString();

export async function listCases(user, since) {
  const rows = user.role === 'ad' ? [] : await sql`SELECT id, owner, version, doc FROM cases ${since ? sql`WHERE updated_at > ${since}` : sql``} ORDER BY case_date DESC, id DESC`;
  return rows.filter((r) => canRead(user, r)).map((r) => ({ v: r.version, doc: { ...decJson(r.doc), id: r.id, owner: r.owner } }));
}

export async function getMaster() {
  const rows = await sql`SELECT key, value FROM master`;
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { ...m, types: withHairCounts(m.types) };
}

// The case row if this user may add or remove its files, else null
export async function editableCase(user, id) {
  const [r] = await sql`SELECT id, owner, case_date, doc FROM cases WHERE id = ${String(id)}`;
  return r && canEdit(user, { ...decJson(r.doc), owner: r.owner }) ? r : null;
}
