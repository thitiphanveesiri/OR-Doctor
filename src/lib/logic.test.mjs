import test from 'node:test';
import assert from 'node:assert/strict';
import '../../public/app/logic.js';

const { mergeCase, crewBad, okSpan } = globalThis;
const base = () => ({ id: 'C-0001', dr: { holes: '', plant: '' }, or: { bp: '', start: '', sent: '', p: [[], [], []], g: {}, q: {} }, req: [], log: ['a'], edits: [] });
const edit = (f) => { const d = base(); f(d); return d; };

test('different fields from two people are both kept', () => {
  const { doc, clash } = mergeCase(base(), edit((d) => { d.dr.holes = '100'; d.log.push('mine'); }), edit((d) => { d.or.bp = '120/80'; d.log.push('theirs'); }), 'doctor');
  assert.equal(doc.dr.holes, '100');
  assert.equal(doc.or.bp, '120/80');
  assert.deepEqual(doc.log, ['a', 'theirs', 'mine']);
  assert.equal(clash.length, 0);
});

test('same field: server wins and it is reported', () => {
  const { doc, clash } = mergeCase(base(), edit((d) => { d.or.bp = '1'; }), edit((d) => { d.or.bp = '2'; }), 'or');
  assert.equal(doc.or.bp, '2');
  assert.deepEqual(clash, [{ path: 'or.bp', mine: '1', kept: '2' }]);
});

test('graft cells of different trimmers merge; a changed trimmer list never mixes columns', () => {
  const two = () => edit((d) => { d.or.p[2] = [{ n: 'A' }, { n: 'B' }]; });
  const a = two(); a.or.g = { 0: ['5'] };
  const b = two(); b.or.g = { 0: [null, '7'] };
  assert.deepEqual(mergeCase(two(), a, b, 'or').doc.or.g[0], ['5', '7']);
  const mine = edit((d) => { d.or.p[2] = [{ n: 'A' }]; d.or.g = { 0: ['5'] }; });
  const theirs = edit((d) => { d.or.p[2] = [{ n: 'B' }]; });
  const r = mergeCase(base(), mine, theirs, 'or');
  assert.deepEqual(r.doc.or.g, {});
  assert.equal(r.clash.at(-1).path, 'or.grafts');
});

test('signature and close are dropped when the data changed underneath', () => {
  const signed = edit((d) => { d.sign = { img: 'x' }; d.final = 'now'; });
  const r = mergeCase(base(), signed, edit((d) => { d.or.bp = '9'; }), 'doctor');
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
