import { json, fail, sameOrigin } from '@/lib/api';
import { destroySession, getUser, audit } from '@/lib/auth';

export async function POST(req) {
  if (!sameOrigin(req)) return fail(403, 'forbidden');
  const u = await getUser();
  await destroySession();
  if (u) await audit(u, 'logout');
  return json({ ok: true });
}
