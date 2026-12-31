// Builds the filled-in case report as ONE sheet that follows the app's report page (same numbered sections, same green/black look).
// Drive turns this HTML into a Google Doc in the case folder next to the photos. Layout is tables with inline styles because Docs ignores CSS grid.
import '../../public/app/logic.js'; // the app's own graft maths (graftTotals, adjusted), so the file always agrees with the screen

const CATS = ['ผู้เจาะ', 'ผู้เก็บ', 'ผู้ทริม', 'ผู้ Circulate', 'ผู้ปลูก', 'ผู้ส่ง', 'ผู้โหลด', 'ผู้ฉีดน้ำ (ช่วงเก็บกราฟ)', 'ผู้ฉีดน้ำ (ช่วงปลูกผม)', 'ผู้ปิดแผล'];
const QUAL = ['Fine', 'Medium', 'Normal'], TRIM = 2, PLANT = 4;
const G = '#0A7D4F', GD = '#066140', SOFT = '#E5F4EC', LINE = '#D5DED8', INK = '#0F1A14', MUT = '#55645B', BAD = '#B3261E';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmtD = (iso) => (iso ? String(iso).split('-').reverse().join('-') : '');
const TD = `border:1px solid ${LINE};padding:1px 4px;font-size:8pt;vertical-align:top`;
const list = (v) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v);
const kv = (pairs, cols = 3) => { // label above value, like the screen
  const rows = []; for (let i = 0; i < pairs.length; i += cols) rows.push(pairs.slice(i, i + cols));
  return `<table width="100%" style="border-collapse:collapse">${rows.map((r) => `<tr>${r.map(([k, v]) => `<td style="${TD}"><span style="color:${MUT};font-size:8pt">${esc(k)}</span><br>${esc(list(v)) || '-'}</td>`).join('')}${`<td style="${TD}"></td>`.repeat(cols - r.length)}</tr>`).join('')}</table>`;
};
const sec = (n, t, body) => `<p style="margin:3px 0 1px;font-size:9.5pt;font-weight:bold;color:${GD};border-bottom:1.5px solid ${G}">${n === '' ? '' : n + '. '}${esc(t)}</p>${body}`;
const hd = (cells, extra = '') => `<tr>${cells.map((x) => `<th style="${TD};background:${SOFT};color:${GD};text-align:center;${extra}">${esc(x)}</th>`).join('')}</tr>`;

export function reportHtml(c, { doctor = '', types = [] } = {}) {
  const o = c.or || {}, d = c.dr || {}, p = o.p || [], T = p[TRIM] || [], adj = c.adj || [];
  const hasT = (t) => t.on || o.g?.[t.id] || adj.some((a) => a.g?.[t.id]);
  const rows = types.filter(hasT).map((t) => [t.id, o.names?.[t.id] ?? t.n]);
  const tot = globalThis.graftTotals(globalThis.adjusted(o.g, adj), T.length, types);
  const crew = `<table width="100%" style="border-collapse:collapse"><tr>${[0, 1, 2, 3, 4].map((i) => cell(i)).join('')}</tr><tr>${[5, 6, 7, 8, 9].map((i) => cell(i)).join('')}</tr></table>`;
  function cell(i) {
    const who = (p[i] || []).map((r) => `${esc(r.n || '-')}${i === PLANT ? ` <span style="color:${MUT}">(หยอด ${esc(r.qty ?? '-')} · Imp ${esc(r.imp ?? '-')})</span>` : r.qty ? ` <span style="color:${MUT}">(${esc(r.qty)})</span>` : ''} <span style="color:${MUT}">${esc(r.s || '-')}–${esc(r.e || '-')}</span>`).join('<br>');
    return `<td width="20%" style="${TD}"><b>${CATS[i]}</b><br>${who || '-'}</td>`;
  }
  const grid = (key, cols) => { // per-trimmer table + total, same as the screen
    if (!T.length) return `<p style="color:${MUT};font-size:9pt">ยังไม่มีผู้ทริม</p>`;
    const val = (id, i) => (key === 'g' && id === 4 ? +T[i].qty || 0 : +o[key]?.[id]?.[i] || 0);
    return `<table width="100%" style="border-collapse:collapse">${hd(['', ...T.map((r, i) => `${i + 1}. ${r.n || '-'}`), 'รวม'])}${cols.map(([id, n]) => `<tr><th style="${TD};text-align:left">${esc(n)}</th>${T.map((_, i) => `<td style="${TD};text-align:center">${val(id, i)}</td>`).join('')}<td style="${TD};text-align:center"><b>${T.reduce((s, _, i) => s + val(id, i), 0)}</b></td></tr>`).join('')}</table>`;
  };
  const after = adj.map((a, k) => { const g2 = globalThis.adjusted(o.g, adj.slice(0, k + 1)); const t2 = globalThis.graftTotals(g2, T.length, types);
    return `<p style="margin:4px 0 1px;font-size:9pt"><b>6.${k + 1} ตารางหลังปรับ</b> · ${esc(a.why)} <span style="color:${MUT}">${esc(a.by)} ${esc(a.at)}</span></p><table width="100%" style="border-collapse:collapse">${hd(['', 'รวม'])}${rows.filter(([id]) => id !== 4).map(([id, n]) => `<tr><th style="${TD};text-align:left">${esc(n)}</th><td style="${TD};text-align:center">${(g2[id] || []).slice(0, T.length).reduce((s, v) => s + (+v || 0), 0)}</td></tr>`).join('')}<tr><th style="${TD};text-align:left">รวมกราฟต์</th><td style="${TD};text-align:center"><b>${t2.grafts}</b></td></tr></table>`; }).join('');
  const k = /^\d+$/.test(String(d.imgN ?? '').trim()) ? `${d.imgN} / ${(d.img || []).length} ${+d.imgN === (d.img || []).length ? '✓' : '⚠ ไม่ตรง'}` : `- / ${(d.img || []).length}`;
  const edits = c.edits || [];
  const two = (a, b) => `<table width="100%" style="border-collapse:collapse"><tr><td width="50%" valign="top" style="padding-right:6px">${a}</td><td width="50%" valign="top" style="padding-left:6px">${b}</td></tr></table>`;
  const media = [...(d.img || []), ...(d.vid || [])].map((f) => esc(f.n)).join(', ');
  return `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>รายงานเคส ${esc(c.id)}</title></head><style>p{margin:1px 0}body{margin:0}</style><body style="font-family:Sarabun,'Noto Sans Thai',sans-serif;color:${INK};font-size:9pt">
<table width="100%" style="border-collapse:collapse"><tr><td style="background:${INK};color:#fff;padding:8px 10px;border-bottom:3px solid ${G}"><b style="font-size:14pt">BEQ D&amp;R Report</b></td><td align="right" style="background:${INK};color:#fff;padding:8px 10px;border-bottom:3px solid ${G}">เคส <b>${esc(c.id)}</b> · ${esc(fmtD(c.date))}${c.void ? ' · <span style="color:#FF8A80">ยกเลิกเคส</span>' : ''}</td></tr></table>
${sec(1, 'ข้อมูลผู้ป่วย', kv([['HN', c.hn], ['ชื่อ', c.name || (c.names || []).filter(Boolean).join(' ')], ['วันเกิด', fmtD(c.dob)], ['อายุ ณ วันทำ', c.age != null ? c.age + ' ปี' : ''], ['เทคนิคปลูกผม', c.proc]], 5))}
${sec(2, 'ข้อมูลหัตถการ', kv([['Case ID', c.id], ['วันที่', fmtD(c.date)], ['ผู้ดูแลเคส', doctor], ['พนักงานที่ดูแลเคส', c.team], ['หัวหน้าทีมปฏิบัติการ', c.lead], ['Sales', c.sale], ['เวลา', `${o.start || '-'} ถึง ${o.end || '-'}`]], 7))}
${two(sec(3, 'สัญญาณชีพ', kv([['BP', o.bp], ['Pulse', o.pulse], ['น้ำหนัก', o.kg]], 3)), sec(4, 'ยาชา Lidocaine', kv([['ขนาดสูงสุด (mg)', o.lido], ['Punch (ขนาด)', o.punch], ['Implanter', o.impl]], 3)))}
${sec(5, 'บุคลากร OR', crew)}
${sec(6, 'กราฟต์', kv([['จำนวนกราฟต์ทั้งหมด', String(tot.grafts)], ['จำนวนเส้นผม (hair grafts) ทั้งหมด', String(tot.hairs)]], 2) + grid('g', rows) + after)}
${two(sec(7, 'For 1-Hair', grid('q', QUAL.map((q) => [q, q]))), sec(8, 'จำนวนรูเจาะและการปลูก (แพทย์)', kv([['จำนวนรูเจาะกราฟต์', d.holes], ['กราฟต์ที่เก็บได้', d.got], ['จำนวนการปลูก', d.plant], ['ภาพ (แพทย์ระบุ / อัปโหลดจริง)', k]], 2)))}
${two(sec(9, 'รายละเอียดของเคส (แพทย์)', `<p>${esc(d.comment || '-')}</p>`), sec(10, 'รายละเอียดของเคส (OR)', `<p>${esc(o.comment || '-')}</p>`))}
${two(sec(11, 'ภาพและวิดีโอ', `<p>ภาพ ${(d.img || []).length} · วิดีโอ ${(d.vid || []).length} (ไฟล์อยู่ในโฟลเดอร์เดียวกับรายงานนี้)<br><span style="color:${MUT}">${media || '-'}</span></p>`), sec(12, 'ภาวะแทรกซ้อน', `<p>${esc((d.comp || '-') + (d.comp === 'มี' ? ': ' + (d.compText || '') : ''))}</p>`))}
${two(sec(13, 'การปิดรายงานและประวัติ', `<p>${c.final ? 'ปิดเมื่อ <b>' + esc(c.final) + '</b>' : '<span style="color:' + BAD + '">ยังไม่ปิด</span>'}${(c.rev || []).map((r) => `<br>Revision ${esc(r.n)}: ${esc(r.why)} <span style="color:${MUT}">${esc(r.at)}</span>`).join('')}</p>`), sec('', 'ลงนามแพทย์ผู้ดูแลเคส', c.sign ? `<p><b>${esc(c.sign.name || c.sign.by)}</b><br><span style="color:${MUT}">ลงนามโดยบัญชี ${esc(c.sign.by)} · ${esc(c.sign.at)}</span></p>` : '<p>(......................................) วันที่ ............</p>'))}
${sec('', `ประวัติการแก้ไขข้อมูล (${edits.length} ครั้ง${edits.length > 3 ? ' · แสดง 3 ล่าสุด ดูทั้งหมดในระบบ' : ''})`, edits.length ? `<table width="100%" style="border-collapse:collapse">${hd(['เมื่อ / โดย', 'รายการ', 'ค่าเดิม', 'ค่าใหม่'])}${edits.slice(0, 3).map((e) => `<tr><td style="${TD}">${esc(e.at)}<br><span style="color:${MUT}">${esc(e.by)}</span></td><td style="${TD}">${esc(e.what)}</td><td style="${TD}">${esc(e.old)}</td><td style="${TD}">${esc(e.nw)}</td></tr>`).join('')}</table>` : `<p style="color:${MUT}">ไม่มีการแก้ไขข้อมูล</p>`)}
<p style="color:${MUT};font-size:8pt">สร้างอัตโนมัติจากระบบ ${esc(new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' '))} (เวลาไทย) · ข้อมูลผู้ป่วย ห้ามเผยแพร่นอกระบบ</p></body></html>`;
}
