// Moves images/videos that are stored in the database over to Google Drive. Run it from your own computer, not on Vercel.
//   DATABASE_URL=... APP_SECRET=... GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... GOOGLE_REFRESH_TOKEN=... DRIVE_ROOT_FOLDER_ID=... node scripts/migrate-media-to-drive.mjs        (dry run: only counts)
//   same variables + --go                      (does the move)   ·   add --limit=5 to try a few files first
// Safe to stop and re-run: a row is switched to Drive only after Drive confirms the same size; files already on Drive are skipped.
// shortcut: one file at a time, whole file in memory (videos up to 500 MB); fine for a one-off move.
import crypto from 'node:crypto';
import postgres from 'postgres';
import { putReport } from '../src/lib/drive.js';
import { reportHtml } from '../src/lib/reporthtml.mjs';

const E = process.env, go = process.argv.includes('--go'), limit = +(process.argv.find((a) => a.startsWith('--limit='))?.split('=')[1] || 0);
for (const k of ['DATABASE_URL', 'APP_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'DRIVE_ROOT_FOLDER_ID']) if (!E[k]) throw new Error('Set ' + k);
const sql = postgres(E.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });

// same encryption as src/lib/crypto.js
const raw = Buffer.from(E.APP_SECRET, 'base64'), key = Buffer.from(crypto.hkdfSync('sha256', raw, Buffer.alloc(0), 'clinic-enc-v1', 32));
const dec = (blob) => { const b = Buffer.from(blob), d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(1, 13), { authTagLength: 16 }); d.setAuthTag(b.subarray(13, 29)); return Buffer.concat([d.update(b.subarray(29)), d.final()]); };
const enc = (buf) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]); };

const API = 'https://www.googleapis.com/drive/v3';
let tok = { v: '', exp: 0 };
const token = async () => {
  if (tok.v && Date.now() < tok.exp - 60_000) return tok.v;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: E.GOOGLE_CLIENT_ID, client_secret: E.GOOGLE_CLIENT_SECRET, refresh_token: E.GOOGLE_REFRESH_TOKEN, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!r.ok) throw new Error('Drive sign-in failed: ' + (j.error || r.status));
  return (tok = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 }).v;
};
const call = async (u, init = {}) => fetch(u, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + (await token()) } });
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
async function child(parent, name) { // same folder layout as src/lib/drive.js: <root>/<YYYY-MM>/<case id>
  const r = await call(`${API}/files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id)&q=${encodeURIComponent(`'${parent}' in parents and name='${esc(name)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)}`);
  const j = await r.json(); if (!r.ok) throw new Error('Drive lookup failed');
  if (j.files[0]) return j.files[0].id;
  const c = await call(`${API}/files?supportsAllDrives=true&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) });
  const cj = await c.json(); if (!c.ok) throw new Error('Drive folder create failed'); return cj.id;
}
async function put(folder, name, mime, buf) {
  const s = await call(`https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,size`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(buf.length) }, body: JSON.stringify({ name, parents: [folder] }) });
  const loc = s.headers.get('location'); if (!s.ok || !loc) throw new Error('Drive upload start failed ' + s.status);
  const r = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': mime }, body: buf }); const j = await r.json();
  if (!r.ok || +j.size !== buf.length) throw new Error('Drive upload not confirmed'); return j.id;
}

const rows = await sql`SELECT m.id, m.case_id, m.name, m.mime, m.data, c.case_date FROM media m JOIN cases c ON c.id = m.case_id WHERE m.mime <> 'application/x-part' ORDER BY m.created_at`;
let todo = [], onDrive = 0;
for (const m of rows) { const b = dec(m.data); if (b.subarray(0, 6).toString() === 'DRIVE:') onDrive++; else todo.push({ m, b }); }
if (limit) todo = todo.slice(0, limit);
console.log(`ไฟล์ทั้งหมด ${rows.length} · อยู่บน Drive แล้ว ${onDrive} · รอย้าย ${todo.length}${go ? '' : '  (dry run: เพิ่ม --go เพื่อย้ายจริง)'}`);
let ok = 0, bad = 0;
if (go) for (const { m, b } of todo) {
  try {
    let bytes = b, parts = null;
    if (b.subarray(0, 6).toString() === 'PARTS:') {
      parts = b.subarray(6).toString().split(',');
      const ps = await sql`SELECT id, data FROM media WHERE case_id = ${m.case_id} AND mime = 'application/x-part' AND id = ANY(${parts}::uuid[])`;
      if (ps.length !== parts.length) throw new Error('ชิ้นส่วนไม่ครบ');
      const by = new Map(ps.map((p) => [p.id, p.data])); bytes = Buffer.concat(parts.map((i) => dec(by.get(i))));
    }
    const folder = await child(await child(E.DRIVE_ROOT_FOLDER_ID, String(m.case_date.toISOString?.().slice(0, 7) ?? m.case_date).slice(0, 7)), m.case_id);
    const id = await put(folder, m.name, m.mime, bytes);
    await sql`UPDATE media SET data = ${enc(Buffer.from('DRIVE:' + id))} WHERE id = ${m.id}`; // switch only after Drive confirmed
    if (parts) await sql`DELETE FROM media WHERE case_id = ${m.case_id} AND mime = 'application/x-part' AND id = ANY(${parts}::uuid[])`;
    ok++; console.log('✓', m.case_id, m.name);
  } catch (e) { bad++; console.log('✗', m.case_id, m.name, e.message); }
}
if (go) console.log(`เสร็จ: ย้ายสำเร็จ ${ok} · ไม่สำเร็จ ${bad}`);
if (process.argv.includes('--reports')) { // report file for every closed case (updates the file if it is already there)
  const M = Object.fromEntries((await sql`SELECT key, value FROM master WHERE key IN ('types', 'doctors')`).map((x) => [x.key, x.value]));
  const cs = await sql`SELECT id, owner, doc FROM cases WHERE NOT is_void`; let n = 0, b = 0;
  for (const r of cs) { const d = JSON.parse(dec(r.doc).toString()); if (!d.final) continue; n++;
    if (go) try { await putReport(r.id, d.date, reportHtml({ ...d, id: r.id }, { doctor: (M.doctors || []).find((x) => x.id === r.owner)?.n || '', types: M.types || [] })); console.log('✓ report', r.id); } catch (e) { b++; console.log('✗ report', r.id, e.message); } }
  console.log(`รายงานของเคสที่ปิดแล้ว ${n} เคส${go ? ` · ไม่สำเร็จ ${b}` : ' (dry run: เติม --go เพื่อสร้างไฟล์)'}`);
}
await sql.end();
