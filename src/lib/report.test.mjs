import test from 'node:test';
import assert from 'node:assert/strict';
import { reportHtml } from './reporthtml.mjs';

const w = (n, o = {}) => ({ n, s: '08:30', e: '16:05', ...o });
const p = []; p[0] = [w('ก')]; p[2] = [w('ข'), w('ค')]; p[9] = [w('ง')];
const c = { id: 'C-1', hn: '00001-0-000001', names: ['สมชาย', '<b>x</b>'], name: 'สมชาย <b>x</b>', date: '2026-12-30', dob: '1990-01-01', age: 36, final: '31-12-2026 09:00', dr: { img: [{ n: 'a.jpg' }, { n: 'b.jpg' }], vid: [], got: '1000', imgN: '2', comp: 'ไม่มี' }, or: { p, g: { 1: [100, 50], 2: [10, 0] } }, adj: [{ g: { 1: [0, -20], 2: [20, 0] }, why: 'แยกกราฟต์', by: 'ก', at: 'x' }], edits: [], sign: { name: 'หมอเอ', by: 'doc', at: 'y' } };
const H = reportHtml(c, { doctor: 'หมอเอ', types: [{ id: 1, n: '1-Hair', on: true, h: 1 }, { id: 2, n: '2-Hair', on: true, h: 2 }] });

test('report follows the app page: numbered sections, crew, totals with adjustments, escaped HTML', () => {
  for (const t of ['1. ข้อมูลผู้ป่วย', '5. บุคลากร OR', '6. กราฟต์', '6.1 ตารางหลังปรับ', '13. การปิดรายงานและประวัติ', 'ลงนามแพทย์ผู้ดูแลเคส']) assert.ok(H.includes(t), t);
  assert.match(H, /C-1/); assert.match(H, /หมอเอ/);
  assert.match(H, /จำนวนกราฟต์ทั้งหมด<\/span><br>160</); // (100+50-20) + (10+20)
  assert.match(H, /จำนวนเส้นผม[^<]*<\/span><br>190</); // 130*1 + 30*2
  assert.ok(!H.includes('<b>x</b>') && H.includes('&lt;b&gt;x&lt;/b&gt;'));
  assert.match(H, /2 \/ 2 ✓/); assert.ok(H.split('<table').length === H.split('</table>').length, 'tables balanced');
});

test('putReport creates the Google Doc once, then updates the same file', async () => {
  Object.assign(process.env, { GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b', GOOGLE_REFRESH_TOKEN: 'c', DRIVE_ROOT_FOLDER_ID: 'root' });
  const { putReport } = await import('./drive.js');
  const calls = []; let reportId = null;
  globalThis.fetch = async (u, init = {}) => {
    u = String(u); calls.push([init.method || 'GET', u]);
    const J = (o) => new Response(JSON.stringify(o), { status: 200 });
    if (u.includes('oauth2')) return J({ access_token: 't', expires_in: 3600 });
    if (u.includes('upload/drive')) { if (!init.method || init.method === 'POST') reportId = 'R1'; return J({ id: 'R1' }); }
    if (u.includes('mimeType')) return J({ files: [{ id: 'F' }] }); // folders exist
    return J({ files: reportId ? [{ id: reportId }] : [] });
  };
  await putReport('C-1', '2026-12-30', H); await putReport('C-1', '2026-12-30', H);
  const ups = calls.filter(([, u]) => u.includes('upload/drive'));
  assert.deepEqual(ups.map(([m]) => m), ['POST', 'PATCH']); assert.ok(ups[1][1].includes('/R1?'));
});
