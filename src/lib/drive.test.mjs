// run: node src/lib/drive.test.mjs   (Google is mocked, nothing real is called)
import assert from 'node:assert/strict';
import { sniff } from './sniff.js';
assert.equal(sniff(Buffer.from([0xff, 0xd8, 0xff, 0])), 'image/jpeg');
assert.equal(sniff(Buffer.from('....ftypqt  ')), 'video/quicktime');
assert.equal(sniff(Buffer.from('....ftypheic')), 'image/heic');
assert.equal(sniff(Buffer.from('....ftypavif')), 'image/avif');
assert.equal(sniff(Buffer.from('....ftypisom')), 'video/mp4');
assert.equal(sniff(Buffer.from('GIF89a')), 'image/gif');
assert.equal(sniff(Buffer.from('....ftypisom')), 'video/mp4');
assert.equal(sniff(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0])), 'video/webm');
assert.equal(sniff(Buffer.from('<html>')), null);

const { driveOn, caseFolder, startUpload } = await import('./drive.js');
assert.equal(driveOn(), false);
Object.assign(process.env, { GOOGLE_CLIENT_ID: 'i', GOOGLE_CLIENT_SECRET: 's', GOOGLE_REFRESH_TOKEN: 'r', DRIVE_ROOT_FOLDER_ID: 'root' });
assert.equal(driveOn(), true);

const calls = [], folders = {};
globalThis.fetch = async (url, init = {}) => {
  url = String(url); calls.push({ url, init });
  const res = (b, h = {}) => ({ ok: true, status: 200, json: async () => b, headers: { get: (k) => h[k.toLowerCase()] ?? null } });
  if (url.includes('oauth2')) return res({ access_token: 'T', expires_in: 3600 });
  if (init.method === 'POST' && url.includes('uploadType=resumable')) return res({}, { location: 'https://upload/session1' });
  if (init.method === 'POST') { const n = JSON.parse(init.body); folders[n.name] = 'id-' + n.name; return res({ id: folders[n.name] }); }
  const name = /name%3D'([^']+)'/.exec(url)?.[1];
  return res({ files: folders[name] ? [{ id: folders[name] }] : [] });
};
assert.equal(await caseFolder('C-0001', '2026-12-05'), 'id-C-0001');
assert.deepEqual(Object.keys(folders), ['2026-12', 'C-0001']);
assert.equal(await caseFolder('C-0001', '2026-12-09'), 'id-C-0001'); // second call finds, does not create again
assert.equal(Object.keys(folders).length, 2);
const loc = await startUpload({ folder: 'f', name: 'a.mp4', mime: 'video/mp4', size: 99, origin: 'https://app.example' });
assert.equal(loc, 'https://upload/session1');
const up = calls.find((c) => c.url.includes('resumable'));
assert.equal(up.init.headers['X-Upload-Content-Length'], '99');
assert.equal(up.init.headers.Origin, 'https://app.example');
assert.equal(up.init.headers.Authorization, 'Bearer T');
console.log('drive ok');
