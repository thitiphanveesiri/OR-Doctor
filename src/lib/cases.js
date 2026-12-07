import { sql } from './db';
import { decJson } from './crypto';
import { canRead, viewDoc } from './rbac';

// Taken before reading, minus a minute, so a save committing at the same moment is picked up by the next poll
export const pollMark = async () => (await sql`SELECT now() - interval '1 minute' AS at`)[0].at.toISOString();

export async function listCases(user, since) {
  const rows = user.role === 'ad' ? [] : await sql`SELECT id, owner, version, doc FROM cases ${since ? sql`WHERE updated_at > ${since}` : sql``} ORDER BY case_date DESC, id DESC`;
  return rows.filter((r) => canRead(user, r)).map((r) => ({ v: r.version, doc: viewDoc(user, { ...decJson(r.doc), id: r.id, owner: r.owner }) }));
}

export async function getMaster() {
  const rows = await sql`SELECT key, value FROM master`;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
