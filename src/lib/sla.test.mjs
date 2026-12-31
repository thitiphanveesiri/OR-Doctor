import test from 'node:test';
import assert from 'node:assert/strict';
import { slaOf, deadline, byDoctor, todoOf, crewMissing } from './slarules.js';

const W = (s) => { const m = /^(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)$/.exec(s); return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]); };
const both = [{}, {}];
const mk = (final, img = both) => ({ id: 'C-1', owner: 'd1', date: '2026-12-20', final, dr: { img } });
const NOW = W('26-12-2026 08:00');

test('deadline is 12:00 the next day', () => assert.equal(deadline('2026-12-20'), W('21-12-2026 12:00')));
test('closed before 12:00 next day = no deduction', () => assert.deepEqual([slaOf(mk('21-12-2026 11:59', []), NOW).days, slaOf(mk('21-12-2026 12:00', []), NOW).pts], [0, 0]));
test('1 minute late = 1 day = 1 point', () => { const r = slaOf(mk('21-12-2026 12:01'), NOW); assert.deepEqual([r.days, r.pts, r.status], [1, 1, 'late']); });
test('12:01 two days later = 2 days', () => assert.equal(slaOf(mk('22-12-2026 12:01'), NOW).days, 2));
test('missing one photo: 0.5 x 1 x days on top', () => assert.equal(slaOf(mk('22-12-2026 12:01', [{}]), NOW).pts, 2 + 0.5 * 1 * 2));
test('no photos at all: missing 2', () => { const r = slaOf(mk('21-12-2026 13:00', []), NOW); assert.deepEqual([r.missing, r.pts], [2, 1 + 0.5 * 2 * 1]); });
test('photos missing but on time = no deduction', () => assert.equal(slaOf(mk('21-12-2026 09:00', []), NOW).pts, 0));
test('not closed yet: counts up to now, statuses', () => {
  assert.equal(slaOf(mk(''), W('21-12-2026 11:00')).status, 'open');
  const r = slaOf(mk(''), W('23-12-2026 08:00')); assert.deepEqual([r.status, r.days], ['overdue', 2]);
});
test('totals per doctor', () => {
  const rows = [{ ...slaOf(mk('21-12-2026 13:00'), NOW), name: 'A' }, { ...slaOf(mk('21-12-2026 10:00'), NOW), name: 'A' }];
  const [d] = byDoctor(rows); assert.deepEqual([d.cases, d.ontime, d.late, d.pts], [2, 1, 1, 1]);
});
test('todo list names what is not filled in', () => {
  const c = { ...mk(''), dr: { img: [{}, {}], imgN: '2', plant: '1500', comp: 'ไม่มี', sent: 'x' }, or: { sent: 'x', start: '09:00', end: '' }, req: [{ done: false }], sign: '' };
  assert.deepEqual(todoOf(c), ['ยังไม่ระบุ ผู้เจาะ, ผู้ทริม, ผู้โหลด, ผู้ปิดแผล', 'เวลาเริ่ม/จบหัตถการยังไม่ครบ', 'OR แจ้งให้แก้ค้าง 1 รายการ', 'แพทย์ยังไม่ลงนาม', 'ยังไม่ปิดรายงาน']);
});
test('crew: needs a named person in เจาะ, ทริม, โหลด, ปิดแผล', () => {
  const p = []; p[0] = [{ n: 'ก' }]; p[2] = [{ n: '  ' }]; p[6] = [{ n: 'ข' }]; p[9] = [];
  assert.deepEqual(crewMissing({ or: { p } }), ['ผู้ทริม', 'ผู้ปิดแผล']);
  p[2] = [{ n: 'ค' }]; p[9] = [{ n: 'ง' }]; assert.deepEqual(crewMissing({ or: { p } }), []);
  assert.deepEqual(slaOf({ ...mk('21-12-2026 13:00'), or: { p } }, NOW).pts, 1); // missing crew alone never deducts by itself
});
