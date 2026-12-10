import crypto from 'node:crypto';

// Optional 2-step login (authenticator app, RFC 6238). The secret is stored encrypted in the master table, so no schema change is needed.
// shortcut: no replay guard for a code reused inside its 30 s window, add one if codes are ever shared.
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const b32 = (buf) => { let bits = '', out = ''; for (const x of buf) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i < bits.length; i += 5) out += A[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)]; return out; };
const unb32 = (s) => { let bits = ''; for (const c of s) bits += A.indexOf(c).toString(2).padStart(5, '0'); return Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))); };
export const hotp = (secret, n) => {
  const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(n));
  const h = crypto.createHmac('sha1', unb32(secret)).update(m).digest(), o = h[19] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0');
};
export const checkCode = (secret, code, now = Date.now()) => /^\d{6}$/.test(code) && [-1, 0, 1].some((d) => hotp(secret, Math.floor(now / 30000) + d) === code);
