import { guard, json } from '@/lib/api';
import { audit } from '@/lib/auth';
import { sql } from '@/lib/db';
import { caseDoc } from '@/lib/cases';
import { canRead } from '@/lib/rbac';

// The browser reports "opened case X"; the server records who and when.
export const POST = guard(['doctor', 'or', 'ex', 'coo', 'ceo'], async (req, _c, user) => {
  const b = await req.json().catch(() => ({}));
  const c = b.a === 'open' && /^C-\d{4,}$/.test(String(b.id)) && (await caseDoc(b.id)); // only for a case this user may read, so the log cannot be forged
  if (c && canRead(user, c)) await audit(user, 'case.open', b.id);
  return json({ ok: true });
});

export const GET = guard(['ad'], async () => json({ rows: await sql`SELECT at, username, action, case_id, ip, detail FROM audit_log ORDER BY id DESC LIMIT 300` }));
