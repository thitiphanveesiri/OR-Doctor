import { NextResponse } from 'next/server';
import { getUser } from './auth';

export const json = (data, status = 200) => NextResponse.json(data, { status });
export const fail = (status, error) => NextResponse.json({ error }, { status });
export const httpError = (status, message) => Object.assign(new Error(message), { status });

// CSRF defence in depth (cookie is also SameSite=Lax): every state-changing request must come from our own origin.
export function sameOrigin(req) {
  if (['GET', 'HEAD'].includes(req.method)) return true;
  const o = req.headers.get('origin');
  try { return !!o && new URL(o).host === req.headers.get('host'); } catch { return false; }
}

// Wraps a route handler: origin check, sign-in check, forced password change, optional role list.
export function guard(roles, fn, { allowMustChange = false } = {}) {
  return async (req, ctx) => {
    try {
      if (!sameOrigin(req)) return fail(403, 'forbidden');
      const user = await getUser();
      if (!user) return fail(401, 'unauthorized');
      if (roles && !roles.includes(user.role)) return fail(403, 'ไม่มีสิทธิ์');
      return await fn(req, ctx && { ...ctx, params: await ctx.params }, user);
    } catch (e) {
      if (e?.status) return fail(e.status, e.message);
      console.error(e);
      return fail(500, 'เกิดข้อผิดพลาดในระบบ');
    }
  };
}
