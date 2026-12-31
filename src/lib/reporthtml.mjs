// Builds the filled-in case report as one HTML page. Drive turns it into a Google Doc that sits in the case folder next to the photos.
const CREW = ['ผู้เจาะ', 'ผู้เก็บ', 'ผู้ทริม', 'ผู้ Circulate', 'ผู้ปลูก', 'ผู้ส่ง', 'ผู้โหลด', 'ผู้ฉีดน้ำ (ช่วงเก็บกราฟ)', 'ผู้ฉีดน้ำ (ช่วงปลูกผม)', 'ผู้ปิดแผล'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const sum = (a) => (Array.isArray(a) ? a : []).reduce((x, v) => x + (+v || 0), 0);
const row = (k, v) => `<tr><th align="left">${esc(k)}</th><td>${esc(v) || '-'}</td></tr>`;
const tbl = (rows) => `<table border="1" cellpadding="4" style="border-collapse:collapse">${rows.join('')}</table>`;

export function reportHtml(c, { doctor = '', types = [] } = {}) {
  const dr = c.dr || {}, or = c.or || {}, names = (c.names || []).filter(Boolean).join(' ') || c.name || '';
  const th = types.filter((t) => c.or?.g?.[t.id] || c.adj?.some((a) => a.g?.[t.id]) || t.on);
  const gRows = th.map((t) => { const base = sum(c.or?.g?.[t.id]), d = (c.adj || []).reduce((x, a) => x + sum(a.g?.[t.id]), 0); return `<tr><td>${esc(c.or?.names?.[t.id] ?? t.n)}</td><td align="right">${base}</td><td align="right">${d ? (d > 0 ? '+' : '') + d : '-'}</td><td align="right"><b>${base + d}</b></td></tr>`; });
  const total = th.reduce((x, t) => x + sum(c.or?.g?.[t.id]) + (c.adj || []).reduce((y, a) => y + sum(a.g?.[t.id]), 0), 0);
  const crew = CREW.map((n, i) => row(n, (or.p?.[i] || []).map((x) => x?.n).filter(Boolean).join(', ')));
  const open = (c.req || []).filter((r) => !r.done);
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานเคส ${esc(c.id)}</title></head><body>
<h1>BEQ D&amp;R Report · เคส ${esc(c.id)}</h1>
${tbl([row('ผู้ป่วย', names), row('HN', c.hn), row('วันเกิด / อายุ', `${c.dob || ''} / ${c.age ?? ''}`), row('วันทำหัตถการ', c.date), row('แพทย์เจ้าของเคส', doctor), row('เทคนิค', c.proc), row('Sales', c.sale), row('สถานะ', c.void ? 'ยกเลิกเคส' : c.final ? 'ปิดรายงาน ' + c.final : 'ยังไม่ปิดรายงาน')])}
<h2>ส่วนแพทย์</h2>
${tbl([row('จำนวนรู (holes)', dr.holes), row('จำนวนกราฟต์ที่เก็บ (got)', dr.got), row('จำนวนการปลูก (plant)', dr.plant), row('จำนวนภาพที่แพทย์ระบุ', dr.imgN), row('ภาพที่อัปโหลด', (dr.img || []).length), row('วิดีโอที่อัปโหลด', (dr.vid || []).length), row('ภาวะแทรกซ้อน', dr.comp + (dr.compText ? ': ' + dr.compText : '')), row('หมายเหตุแพทย์', dr.comment), row('ส่งข้อมูลแพทย์', dr.sent)])}
<h2>ส่วน OR</h2>
${tbl([row('ความดัน', or.bp), row('ชีพจร', or.pulse), row('น้ำหนัก (กก.)', or.kg), row('ยาชา', or.lido), row('เวลาเริ่ม – จบ', `${or.start || ''} – ${or.end || ''}`), row('หมายเหตุ OR', or.comment), row('ส่งข้อมูล OR', or.sent)])}
<h3>ผู้ปฏิบัติงาน</h3>${tbl(crew)}
<h3>จำนวนกราฟต์ (รวมทุกคน, รวมการปรับ 6.x)</h3>
<table border="1" cellpadding="4" style="border-collapse:collapse"><tr><th>ชนิด</th><th>เดิม</th><th>ปรับ</th><th>รวม</th></tr>${gRows.join('')}<tr><td><b>รวมกราฟต์</b></td><td></td><td></td><td align="right"><b>${total}</b></td></tr></table>
${(c.adj || []).length ? `<h3>เหตุผลการปรับ</h3><ul>${c.adj.map((a, k) => `<li>6.${k + 1}: ${esc(a.why || a.note || '')}</li>`).join('')}</ul>` : ''}
<h2>การแก้ไข / ลงนาม</h2>
${tbl([row('OR แจ้งให้แก้ค้าง', open.length ? open.map((r) => r.msg).join(' | ') : 'ไม่มี'), row('ลงนามแพทย์', c.sign), row('ปิดรายงานเมื่อ', c.final)])}
<p>สร้างอัตโนมัติจากระบบเมื่อ ${esc(new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' '))} (เวลาไทย) · ข้อมูลผู้ป่วย ห้ามเผยแพร่นอกระบบ</p></body></html>`;
}
