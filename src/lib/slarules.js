// SLA rules announced for doctors (shown only to admin / CEO / COO):
//  1) close the case AND send both forms by 12:00 on the day after the procedure; late by even 1 minute = 1 point per day, counted every calendar day
//  2) at least 2 photos are expected per case (Before and After); each missing photo costs 0.5 point per late day  =>  0.5 × missing photos × late days
//     (photos are not typed in the app, so "missing" = 2 minus the number uploaded)
// Times in cases are Bangkok wall-clock strings ("dd-mm-yyyy hh:mm"), so all math below uses Bangkok wall-clock milliseconds.
const DAY = 864e5, NEED_PHOTOS = 2;
// positions that must have at least one named person (indexes follow the app's CATS list)
const NEED_CREW = [[0, 'ผู้เจาะ'], [2, 'ผู้ทริม'], [6, 'ผู้โหลด'], [9, 'ผู้ปิดแผล']];
export const crewMissing = (c) => NEED_CREW.filter(([i]) => !(c.or?.p?.[i] || []).some((x) => String(x?.n || '').trim())).map(([, n]) => n);
const stamp = (s) => { const m = /^(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)$/.exec(s || ''); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
export const wallNow = (t = Date.now()) => t + 7 * 36e5;
export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export const deadline = (date) => { const [y, m, d] = date.split('-').map(Number); return Date.UTC(y, m - 1, d + 1, 12, 0); };

// What is still not filled in (same idea as the "check before closing" box in the app; per-row time checks are not repeated here)
export function todoOf(c) {
  const t = [], d = c.dr || {}, o = c.or || {}, n = (d.img || []).length;
  if (!d.sent) t.push('บันทึกแพทย์ยังไม่ส่ง');
  if (!o.sent) t.push('บันทึก OR ยังไม่ส่ง');
  if (!String(d.plant ?? '').trim()) t.push('จำนวนการปลูกยังไม่กรอก');
  if (String(d.imgN ?? '').trim() === '' || +d.imgN !== n) t.push(`จำนวนภาพที่แพทย์ระบุไม่ตรงกับที่อัปโหลด (${n} ภาพ)`);
  if (d.comp === 'มี' && !String(d.compText ?? '').trim()) t.push('ยังไม่ระบุรายละเอียดภาวะแทรกซ้อน');
  const cm = crewMissing(c);
  if (cm.length) t.push('ยังไม่ระบุ ' + cm.join(', '));
  if (!o.start || !o.end) t.push('เวลาเริ่ม/จบหัตถการยังไม่ครบ');
  const open = (c.req || []).filter((r) => !r.done).length;
  if (open) t.push(`OR แจ้งให้แก้ค้าง ${open} รายการ`);
  if (!c.sign) t.push('แพทย์ยังไม่ลงนาม');
  if (!c.final) t.push('ยังไม่ปิดรายงาน');
  return t;
}

// One case -> its SLA result. `c` needs date, owner, final, dr.img; `now` = wall-clock ms.
export function slaOf(c, now) {
  const dl = deadline(c.date);
  const done = c.final ? stamp(c.final) ?? dl : null; // an unreadable stamp is treated as on time rather than punishing someone
  const days = Math.max(0, Math.ceil(((done ?? now) - dl) / DAY));
  const photos = (c.dr?.img || []).length, missing = Math.max(0, NEED_PHOTOS - photos);
  return { id: c.id, date: c.date, owner: c.owner, pname: String(c.name || (Array.isArray(c.names) ? c.names.join(' ') : '')), deadline: dl, done, days, photos, missing, todo: todoOf(c), crew: crewMissing(c), auto: days + 0.5 * missing * days, pts: days + 0.5 * missing * days, status: done != null ? (days ? 'late' : 'ontime') : now > dl ? 'overdue' : 'open' };
}

export function byDoctor(rows) {
  const m = new Map();
  for (const r of rows) {
    const d = m.get(r.owner) || { id: r.owner, n: r.name, cases: 0, ontime: 0, late: 0, overdue: 0, open: 0, pts: 0 };
    d.cases++; d[r.status]++; d.pts += r.pts; m.set(r.owner, d);
  }
  return [...m.values()].sort((a, b) => b.pts - a.pts || a.n.localeCompare(b.n, 'th'));
}

