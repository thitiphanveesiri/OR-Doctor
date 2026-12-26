// SLA rules announced for doctors (shown only to admin / CEO / COO):
//  1) close the case AND send both forms by 12:00 on the day after the procedure; late by even 1 minute = 1 point per day, counted every calendar day
//  2) two photo types are required, Before and After; each missing type costs 0.5 point per late day  =>  0.5 × missing types × late days
// Times in cases are Bangkok wall-clock strings ("dd-mm-yyyy hh:mm"), so all math below uses Bangkok wall-clock milliseconds.
const DAY = 864e5, PHOTOS = ['before', 'after'];
const stamp = (s) => { const m = /^(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)$/.exec(s || ''); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
export const wallNow = (t = Date.now()) => t + 7 * 36e5;
export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export const deadline = (date) => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d + 1, 12, 0); };

// One case -> its SLA result. `c` needs date, owner, final, dr.img[{t}]; `now` = wall-clock ms.
export function slaOf(c, now) {
  const dl = deadline(c.date);
  const done = c.final ? stamp(c.final) ?? dl : null; // an unreadable stamp is treated as on time rather than punishing someone
  const days = Math.max(0, Math.ceil(((done ?? now) - dl) / DAY));
  const have = new Set((c.dr?.img || []).map((f) => f.t));
  const missing = PHOTOS.filter((t) => !have.has(t));
  return { id: c.id, date: c.date, owner: c.owner, deadline: dl, done, days, missing, pts: days + 0.5 * missing.length * days, status: done != null ? (days ? 'late' : 'ontime') : now > dl ? 'overdue' : 'open' };
}

export function byDoctor(rows) {
  const m = new Map();
  for (const r of rows) {
    const d = m.get(r.owner) || { id: r.owner, n: r.name, cases: 0, ontime: 0, late: 0, overdue: 0, open: 0, pts: 0 };
    d.cases++; d[r.status]++; d.pts += r.pts; m.set(r.owner, d);
  }
  return [...m.values()].sort((a, b) => b.pts - a.pts || a.n.localeCompare(b.n, 'th'));
}

