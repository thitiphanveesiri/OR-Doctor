import test from 'node:test';
import assert from 'node:assert/strict';
import { hotp, checkCode } from './totpcode.js';

const S = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // RFC 6238 test secret "12345678901234567890"
test('TOTP matches the RFC 6238 vectors and accepts one step of clock drift', () => {
  assert.equal(hotp(S, 1), '287082'); // T=59 s
  assert.equal(hotp(S, 37037036), '081804'); // T=1111111109 s
  assert.ok(checkCode(S, '287082', 59_000) && checkCode(S, '287082', 89_000));
  assert.ok(!checkCode(S, '287082', 200_000) && !checkCode(S, 'abc123', 59_000));
});
