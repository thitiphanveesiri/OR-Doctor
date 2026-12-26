import { guard, json, fail } from '@/lib/api';
import { audit } from '@/lib/auth';
import { slaReport, wallNow, isoDay } from '@/lib/sla';

// SLA summary: admin, CEO and COO only (not the doctors themselves, not other executives). Alerts for yesterday/today go to admin only.
export const GET = guard(['ad', 'ceo', 'coo'], async (req, _c, user) => {
  const q = new URL(req.url).searchParams, now = wallNow();
  const from = q.get('from') || isoDay(now - 29 * 864e5), to = q.get('to') || isoDay(now);
  const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
  if (!ok(from) || !ok(to) || from > to || Date.parse(to) - Date.parse(from) > 400 * 864e5) return fail(400, 'ช่วงวันที่ไม่ถูกต้อง');
  await audit(user, 'sla.view', null, `${from}..${to}`);
  return json(await slaReport(from, to, user.role === 'ad'));
});
