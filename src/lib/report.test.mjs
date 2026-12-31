import test from 'node:test';
import assert from 'node:assert/strict';
import { reportHtml } from './reporthtml.mjs';

const c = { id: 'C-1', hn: '00001-0-000001', names: ['สมชาย', '<b>x</b>'], date: '2026-12-30', dob: '1990-01-01', final: '31-12-2026 09:00', dr: { img: [{}, {}], vid: [], got: '1000', comp: 'ไม่มี' }, or: { p: [[{ n: 'ก' }], [], [{ n: 'ข' }, { n: 'ค' }]], g: { 1: [100, 50], 2: [10, 0] } }, adj: [{ g: { 1: [0, -20], 2: [20, 0] }, why: 'แยกกราฟต์' }], req: [{ msg: 'แก้เวลา', done: '' }] };
const H = reportHtml(c, { doctor: 'หมอเอ', types: [{ id: 1, n: '1-Hair', on: true }, { id: 2, n: '2-Hair', on: true }] });

test('report shows case, crew, totals with adjustments, and escapes HTML', () => {
  assert.match(H, /C-1/); assert.match(H, /หมอเอ/); assert.match(H, /ผู้เจาะ<\/th><td>ก</); assert.match(H, /ผู้ทริม<\/th><td>ข, ค</);
  assert.match(H, /<b>130<\/b>/); // 1-Hair 150 - 20
  assert.match(H, /<b>160<\/b>/); // 130 + (10 + 20)
  assert.ok(!H.includes('<b>x</b>') && H.includes('&lt;b&gt;x&lt;/b&gt;'));
  assert.match(H, /แก้เวลา/); assert.match(H, /แยกกราฟต์/);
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
