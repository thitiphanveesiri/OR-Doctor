import test from 'node:test';
import assert from 'node:assert/strict';
import { dateOk, applyWrite, canEdit, canRead, newCase, scrub, emptyDr } from './rbac.js';

const owner = { role: 'doctor', doctor_id: 'd1', person: 'หมอเอ' };
const nurse = { role: 'or', person: 'บี' };
const doc = () => ({ id: 'C-0001', owner: 'd1', team: ['บี'], lead: 'หมอเอ', hn: '1', dr: { ...emptyDr(), plant: '10' }, or: { sent: '', bp: '' }, req: [], log: [], edits: [], sign: { name: 'x' } });

test('only the case team fills; others, executives and closed cases are refused', () => {
  assert.ok(canEdit(nurse, doc()));
  assert.ok(!canEdit({ role: 'or', person: 'ซี' }, doc()));
  assert.ok(!canEdit({ role: 'doctor', doctor_id: 'd2', person: 'หมอบี' }, doc()));
  assert.ok(!canEdit({ role: 'ceo' }, doc()));
  assert.ok(!canEdit(nurse, { ...doc(), final: 'now' }));
  assert.throws(() => applyWrite({ role: 'or', person: 'ซี' }, doc(), doc()), { status: 403 });
});

test('OR fills only the OR form: doctor form, case details, sign and close are ignored', () => {
  const inc = { ...doc(), final: 'now', hn: '2', sign: { name: 'fake' }, dr: { ...emptyDr(), holes: '5', plant: '99', sent: 'now' }, or: { sent: '', bp: '120/80' } };
  const out = applyWrite(nurse, doc(), inc);
  assert.deepEqual([out.or.bp, out.dr.holes, out.dr.plant, out.dr.sent, out.final, out.hn, out.sign], ['120/80', '', '10', '', undefined, '1', undefined]);
});

test('after OR submits, OR can only ask the doctor for a fix', () => {
  const sent = () => ({ ...doc(), or: { sent: 'x', bp: '1' } });
  assert.ok(!canEdit(nurse, sent()));
  const out = applyWrite(nurse, sent(), { ...sent(), or: { sent: 'x', bp: '999' }, req: [{ k: 'a', msg: 'fix', by: 'บี' }] });
  assert.deepEqual([out.or.bp, out.req.length, out.req[0].done], ['1', 1, '']);
});

test('who reads: owner, chief doctor, executives, OR in the team; nobody else', () => {
  const d2 = { role: 'doctor', doctor_id: 'd2', person: 'หมอบี' }, chief = { ...d2, chief: true };
  assert.deepEqual([owner, chief, { role: 'ceo' }, nurse, d2, { role: 'or', person: 'ซี' }].map((u) => canRead(u, doc())), [true, true, true, true, false, false]);
});

test('chief doctor edits both forms of any case but cannot sign, close or reopen', () => {
  const chief = { role: 'doctor', doctor_id: 'd2', person: 'หมอบี', chief: true };
  assert.ok(canEdit(chief, { ...doc(), final: 'now' }));
  const out = applyWrite(chief, doc(), { ...doc(), final: 'now', sign: { name: 'fake' }, dr: { ...emptyDr(), holes: '7' }, or: { sent: '', bp: '90' } });
  assert.deepEqual([out.dr.holes, out.or.bp, out.final, out.sign], ['7', '90', undefined, undefined]);
});

test('only doctors create cases; OR gets no doctor form back', () => {
  assert.throws(() => newCase(nurse, doc()), { status: 403 });
  assert.equal(newCase(owner, doc()).owner, 'd1');
  const s = scrub(nurse, { ...doc(), edits: [{ x: 1 }], line: [{ y: 1 }] });
  assert.deepEqual([s.dr.plant, s.edits, s.line], ['', [], []]);
  assert.equal(scrub(owner, doc()).dr.plant, '10');
});

test('doctor adds graft adjustments after OR is sent; cannot rewrite or remove them', () => {
  const sent = () => ({ ...doc(), or: { sent: 'x' }, adj: [{ why: 'a', g: { 0: [1] } }] });
  const more = sent(); more.adj.push({ why: 'b', g: { 1: [-1] } });
  assert.equal(applyWrite(nurse, sent(), more).adj.length, 1); // OR cannot, it is submitted
  const out = applyWrite(owner, sent(), more);
  assert.equal(out.adj.length, 2);
  assert.throws(() => applyWrite(owner, sent(), { ...sent(), adj: [] }), { status: 409 });
  assert.throws(() => applyWrite(owner, sent(), { ...sent(), adj: [...sent().adj, { why: 'c', g: { 0: ['<b>'] } }] }), { status: 400 });
});

test('owner signature is removed when the owner edits after signing', () => {
  const inc = doc(); delete inc.sign;
  assert.equal(applyWrite(owner, doc(), inc).sign, undefined);
});

test('procedure date: today or up to 2 days back only', () => {
  const now = new Date('2026-12-18T05:00:00Z');
  assert.ok(dateOk('2026-12-18', now) && dateOk('2026-12-17', now) && dateOk('2026-12-16', now));
  assert.ok(!dateOk('2026-12-15', now) && !dateOk('2026-12-19', now) && !dateOk('2027-01-01', now));
});
