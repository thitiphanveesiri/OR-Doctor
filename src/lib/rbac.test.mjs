import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWrite, canEdit, emptyDr } from './rbac.js';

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

test('team member fills both records but cannot sign, close, send for the doctor or set the plant count', () => {
  const inc = { ...doc(), final: 'now', hn: '2', sign: { name: 'fake' }, dr: { ...emptyDr(), holes: '5', plant: '99', sent: 'now' }, or: { sent: '', bp: '120/80' } };
  const out = applyWrite(nurse, doc(), inc);
  assert.deepEqual([out.or.bp, out.dr.holes, out.dr.plant, out.dr.sent, out.final, out.hn, out.sign], ['120/80', '5', '10', '', undefined, '1', undefined]);
});

test('owner signature is removed when the owner edits after signing', () => {
  const inc = doc(); delete inc.sign;
  assert.equal(applyWrite(owner, doc(), inc).sign, undefined);
});

test('team adds graft adjustments after OR is sent, but cannot rewrite or remove them', () => {
  const sent = () => ({ ...doc(), or: { sent: 'x' }, adj: [{ why: 'a', g: { 0: [1] } }] });
  const more = sent(); more.adj.push({ why: 'b', g: { 1: [-1] } });
  const out = applyWrite(nurse, sent(), more);
  assert.equal(out.adj.length, 2);
  assert.equal(out.sign, undefined);
  assert.throws(() => applyWrite(nurse, sent(), { ...sent(), adj: [] }), { status: 409 });
  assert.throws(() => applyWrite(nurse, sent(), { ...sent(), adj: [...sent().adj, { why: 'c', g: { 0: ['<b>'] } }] }), { status: 400 });
});
