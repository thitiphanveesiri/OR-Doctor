import { sql } from './db';
import { decJson } from './crypto';
import { canRead, viewDoc } from './rbac';

export async function listCases(user) {
  const rows = user.role === 'ad' ? [] : await sql`SELECT id, owner, version, doc FROM cases ORDER BY case_date DESC, id DESC`;
  return rows.filter((r) => canRead(user, r)).map((r) => ({ v: r.version, doc: viewDoc(user, { ...decJson(r.doc), id: r.id, owner: r.owner }) }));
}

export async function getMaster() {
  const rows = await sql`SELECT key, value FROM master`;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
