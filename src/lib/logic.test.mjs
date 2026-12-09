import test from 'node:test';
import assert from 'node:assert/strict';
import '../../public/app/logic.js';

const { mergeCase, crewBad, okSpan, graftTotals, adjusted, punchOk, splits, splitDelta, parseD, beToCe } = globalThis;
const base = () => ({ id: 'C-0001', dr: { holes: '', plant: '' }, or: { bp: '', start: '', sent: '', p: [[], [], []], g: {}, q: {} }, req: [], log: ['a'], edits: [] });
const edit = (f) => { const d = base(); f(d); return d; };

test('different fields from two people are both kept', () => {
  const { doc, clash } = mergeCase(base(), edit((d) => { d.dr.holes = '100'; d.log.push('mine'); }), edit((d) => { d.or.bp = '120/80'; d.log.push('theirs'); }), true);
  assert.equal(doc.dr.holes, '100');
  assert.equal(doc.or.bp, '120/80');
  assert.deepEqual(doc.log, ['a', 'theirs', 'mine']);
  assert.equal(clash.length, 0);
});

test('same field: server wins and it is reported', () => {
  const { doc, clash } = mergeCase(base(), edit((d) => { d.or.bp = '1'; }), edit((d) => { d.or.bp = '2'; }), false);
  assert.equal(doc.or.bp, '2');
  assert.deepEqual(clash, [{ path: 'or.bp', mine: '1', kept: '2' }]);
});

test('graft cells of different trimmers merge; a changed trimmer list never mixes columns', () => {
  const two = () => edit((d) => { d.or.p[2] = [{ n: 'A' }, { n: 'B' }]; });
  const a = two(); a.or.g = { 0: ['5'] };
  const b = two(); b.or.g = { 0: [null, '7'] };
  assert.deepEqual(mergeCase(two(), a, b, false).doc.or.g[0], ['5', '7']);
  const mine = edit((d) => { d.or.p[2] = [{ n: 'A' }]; d.or.g = { 0: ['5'] }; });
  const theirs = edit((d) => { d.or.p[2] = [{ n: 'B' }]; });
  const r = mergeCase(base(), mine, theirs, false);
  assert.deepEqual(r.doc.or.g, {});
  assert.equal(r.clash.at(-1).path, 'or.grafts');
});

test('signature and close are dropped when the data changed underneath', () => {
  const signed = edit((d) => { d.sign = { img: 'x' }; d.final = 'now'; });
  const r = mergeCase(base(), signed, edit((d) => { d.or.bp = '9'; }), true);
  assert.equal(r.doc.sign, undefined);
  assert.ok(!r.doc.final);
});

test('procedure that runs past midnight', () => {
  const o = { start: '22:00', end: '02:00' };
  assert.ok(okSpan(o.start, o.end));
  assert.ok(!okSpan('11:30', '10:30'));
  assert.ok(!okSpan('09:00', '09:00'));
  assert.deepEqual(crewBad({ s: '23:00', e: '01:00' }, o), { s: false, e: false, o: false });
  assert.deepEqual(crewBad({ s: '21:00', e: '01:00' }, o), { s: true, e: false, o: false });
  assert.deepEqual(crewBad({ s: '23:00', e: '03:00' }, o), { s: false, e: true, o: false });
  assert.deepEqual(crewBad({ s: '01:00', e: '23:00' }, o).o, true);
  assert.deepEqual(crewBad({ s: '10:00', e: '09:00' }, { start: '09:00', end: '12:00' }).o, true);
});

test('graft and hair totals skip Transaction and removed trimmer columns', () => {
  const types = [{ id: 0, h: 1 }, { id: 1, h: 2 }, { id: 2, h: 3 }, { id: 5, h: 4 }, { id: 3 }, { id: 4 }];
  const g = { 0: ['1', '1', '99'], 1: ['2'], 2: [null, '3'], 5: ['4'], 3: ['5'], 4: ['100'] };
  assert.deepEqual(graftTotals(g, 2, types), { grafts: 2 + 2 + 3 + 4 + 5, hairs: 2 + 4 + 9 + 16 });
});

test('adjustments add to table 6 without changing it; concurrent ones are not stacked', () => {
  const g = { 0: ['100'], 1: ['200'] };
  assert.deepEqual(adjusted(g, [{ g: { 0: [20], 1: [-10] } }]), { 0: [120], 1: [190] });
  assert.deepEqual(g, { 0: ['100'], 1: ['200'] });
  const mine = edit((d) => { d.adj = [{ why: 'a', g: { 0: [1] } }]; });
  const theirs = edit((d) => { d.adj = [{ why: 'b', g: { 0: [2] } }]; });
  const r = mergeCase(base(), mine, theirs, false);
  assert.deepEqual(r.doc.adj.map((a) => a.why), ['b']);
  assert.equal(r.clash[0].path, 'adj');
});

test('punch size is a positive number', () => {
  assert.deepEqual(['0.9', '1', '1.25', '0', '-1', '1,2', 'abc', ''].map(punchOk), [true, true, true, false, false, false, false, false]);
});

test('splitting grafts keeps the hair count', () => {
  const types = [1, 2, 3, 4].map((h) => ({ id: h * 10, h }));
  assert.deepEqual(splits(3), [[2, 1], [1, 1, 1]]);
  assert.equal(splits(4).length, 4);
  assert.deepEqual(splitDelta(types, 20, 20, [1, 1]), { 20: -20, 10: 40 });
  assert.deepEqual(splitDelta(types, 30, 30, [2, 1]), { 30: -30, 20: 30, 10: 30 });
  for (const t of types) for (const parts of splits(t.h)) assert.equal(Object.entries(splitDelta(types, t.id, 7, parts)).reduce((a, [id, v]) => a + (id / 10) * v, 0), 0);
});

const crewCase = (rows, img = []) => ({ or: { p: [rows], g: {}, q: {} }, dr: { img }, log: [] });
const row = (n, qty = '') => ({ n, qty, s: '', e: '' });

test('a count never moves to another person when rows are removed and added elsewhere', () => {
  const base = crewCase([row('x'), row('y')]);
  const { doc, clash } = mergeCase(base, crewCase([row('x'), row('y', '500')]), crewCase([row('y'), row('z')]), false);
  assert.deepEqual(doc.or.p[0], [row('y', '500'), row('z')]);
  assert.deepEqual(clash, []);
});

test('two people adding the same person keep both sets of numbers', () => {
  const { doc } = mergeCase(crewCase([]), crewCase([row('x', '5')]), crewCase([{ ...row('x'), s: '09:00' }]), false);
  assert.deepEqual(doc.or.p[0], [{ n: 'x', qty: '5', s: '09:00', e: '' }]);
});

test('deleting one photo while another is uploaded keeps the upload', () => {
  const a = { id: 'a' }, b = { id: 'b' };
  assert.deepEqual(mergeCase(crewCase([], [a]), crewCase([], [a, b]), crewCase([], []), true).doc.dr.img, [b]);
});

test('dates: real days only, and no impossible years', () => {
  assert.equal(parseD('09-12-2026', 2026), '2026-12-09');
  for (const bad of ['31-02-2026', '01-20-2222', '09-12-2569', '01-01-1899', '9-12-2026', '']) assert.equal(parseD(bad, 2026), null, bad);
});

test('Buddhist years are converted, everything else is left alone', () => {
  assert.equal(beToCe('07-01-2546', 2026), '07-01-2003');
  assert.equal(parseD(beToCe('29-02-2567', 2026), 2026), '2024-02-29');
  for (const same of ['07-01-2003', '07-01-254', '01-01-2442', '01-01-2571', '01-20-2222']) assert.equal(beToCe(same, 2026), same);
});
