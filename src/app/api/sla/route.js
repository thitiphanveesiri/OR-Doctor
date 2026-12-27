import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { slaReport, wallNow, isoDay } from '@/lib/sla';

// shortcut: cache and rate limit live in this server instance's memory (serverless may run several), upgrade to a shared store if abuse shows up.
const HIT = new Map(), USE = new Map();
const TTL = 60e3, PER_MIN = 20;
// SLA summary: admin, CEO and COO only (not the doctors themselves, not other executives). Alerts for yesterday/today go to admin only.
export const GET = guard(['ad', 'ceo', 'coo'], async (req, _c, user) => {
  const q = new URL(req.url).searchParams, now = wallNow();
  const from = q.get('from') || isoDay(now - 29 * 864e5), to = q.get('to') || isoDay(now);
  const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (!ok(from) || !ok(to) || from > to || Date.parse(to) - Date.parse(from) > 400 * 864e5) return fail(400, 'ช่วงวันที่ไม่ถูกต้อง');
  const t = Date.now(), u = (USE.get(user.id) || []).filter((x) => t - x < 60e3);
  if (u.length >= PER_MIN) return fail(429, 'เปิดบ่อยเกินไป รอสักครู่');
  USE.set(user.id, [...u, t]);
  await audit(user, 'sla.view', null, `${from}..${to}`);
  const k = `${from}|${to}|${user.role === 'ad'}`, h = HIT.get(k);
  if (h && t - h.t < TTL) return json(h.v);
  const v = await slaReport(from, to, user.role === 'ad');
  if (HIT.size > 50) HIT.clear();
  HIT.set(k, { t, v });
  return json(v);
});
