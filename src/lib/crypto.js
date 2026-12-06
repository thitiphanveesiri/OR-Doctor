import crypto from 'node:crypto';

// All patient data is encrypted at the application layer (AES-256-GCM) before it reaches the database.
// Two keys are derived from APP_SECRET so one key is never used for two purposes.
let keys;
function k() {
  if (keys) return keys;
  const raw = Buffer.from(process.env.APP_SECRET || '', 'base64');
  if (raw.length < 32) throw new Error('APP_SECRET must be at least 32 bytes (base64)');
  const d = (info) => Buffer.from(crypto.hkdfSync('sha256', raw, Buffer.alloc(0), info, 32));
  return (keys = { enc: d('clinic-enc-v1'), mac: d('clinic-mac-v1') });
}

export function encrypt(buf) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k().enc, iv);
  const ct = Buffer.concat([c.update(buf), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]); // version | iv | tag | ciphertext
}

export function decrypt(blob) {
  const b = Buffer.from(blob);
  if (b[0] !== 1) throw new Error('unknown ciphertext version');
  const d = crypto.createDecipheriv('aes-256-gcm', k().enc, b.subarray(1, 13), { authTagLength: 16 });
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
}

export const encJson = (o) => encrypt(Buffer.from(JSON.stringify(o), 'utf8'));
export const decJson = (b) => JSON.parse(decrypt(b).toString('utf8'));
// Searchable but irreversible fingerprint of an HN, used to block duplicate (HN, date) cases
export const hnHash = (hn) => crypto.createHmac('sha256', k().mac).update(String(hn)).digest('hex');
