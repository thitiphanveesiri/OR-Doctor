// Google Drive storage for case media. Off unless all four env vars are set, so the app keeps using the database until then.
// shortcut: signs in with one owner's OAuth refresh token (fine for a personal Drive test and for a Workspace Shared Drive);
// switch to a service account when the company Shared Drive is ready.
const API = 'https://www.googleapis.com/drive/v3';
const UP = 'https://www.googleapis.com/upload/drive/v3/files';
const env = () => process.env;
export const driveOn = () => !!(env().GOOGLE_CLIENT_ID && env().GOOGLE_CLIENT_SECRET && env().GOOGLE_REFRESH_TOKEN && env().DRIVE_ROOT_FOLDER_ID);

let tok = { v: '', exp: 0 };
async function token() {
  if (tok.v && Date.now() < tok.exp - 60_000) return tok.v;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: env().GOOGLE_CLIENT_ID, client_secret: env().GOOGLE_CLIENT_SECRET, refresh_token: env().GOOGLE_REFRESH_TOKEN, grant_type: 'refresh_token' }) });
  const j = await r.json();
  if (!r.ok) throw new Error('Drive sign-in failed: ' + (j.error || r.status));
  tok = { v: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return tok.v;
}
const call = async (url, init = {}) => fetch(url, { ...init, headers: { ...init.headers, Authorization: 'Bearer ' + (await token()) } });
const q = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function child(parent, name) {
  const r = await call(`${API}/files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id)&q=${encodeURIComponent(`'${parent}' in parents and name='${q(name)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`)}`);
  const j = await r.json();
  if (!r.ok) throw new Error('Drive lookup failed');
  if (j.files[0]) return j.files[0].id;
  const c = await call(`${API}/files?supportsAllDrives=true&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) });
  const cj = await c.json();
  if (!c.ok) throw new Error('Drive folder create failed');
  return cj.id;
}
// <root>/<YYYY-MM>/<case id>. shortcut: found by name on each call, no cached id, so no database change is needed; two parallel first uploads could create two folders.
export async function caseFolder(caseId, isoDate) {
  return child(await child(env().DRIVE_ROOT_FOLDER_ID, (isoDate instanceof Date ? isoDate.toISOString() : String(isoDate)).slice(0, 7)), caseId);
}

// The browser uploads straight to Google with this one-time address (no file ever passes through our server).
export async function startUpload({ folder, name, mime, size, origin }) {
  const r = await call(`${UP}?uploadType=resumable&supportsAllDrives=true&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size), Origin: origin }, body: JSON.stringify({ name, parents: [folder] }) });
  const loc = r.headers.get('location');
  if (!r.ok || !loc) throw new Error('Drive upload start failed');
  return loc;
}

export async function info(id) {
  const r = await call(`${API}/files/${encodeURIComponent(id)}?supportsAllDrives=true&fields=id,mimeType,size,parents,trashed`);
  return r.ok ? r.json() : null;
}
export async function head(id, n = 16) {
  const r = await call(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, { headers: { Range: `bytes=0-${n - 1}` } });
  return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
}
// Streams the file (Range passed through so video can seek, iOS Safari needs it)
export async function open(id, range) {
  return call(`${API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, { headers: range ? { Range: range } : {} });
}
// Moves to the Drive trash (recoverable for 30 days) rather than erasing for good
export async function trash(id) {
  await call(`${API}/files/${encodeURIComponent(id)}?supportsAllDrives=true`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
}

// A media row whose bytes start with "DRIVE:" holds the Drive file id instead of the file itself. shortcut: marker instead of a column, to avoid a database migration; add a column when migrations are approved.
export const driveId = (buf) => (buf.subarray(0, 6).toString() === 'DRIVE:' ? buf.subarray(6).toString() : null);

// Report file: one Google Doc named "รายงานเคส <id>" kept in the case folder (made from HTML, updated in place on each save of a closed case).
export async function putReport(caseId, isoDate, html) {
  const folder = await caseFolder(caseId, isoDate), name = `รายงานเคส ${caseId}`;
  const f = await call(`${API}/files?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id)&q=${encodeURIComponent(`'${folder}' in parents and name='${q(name)}' and trashed=false`)}`);
  const fj = await f.json();
  if (!f.ok) throw new Error('Drive lookup failed');
  const B = 'rpt' + Date.now(), existing = fj.files[0]?.id;
  const meta = existing ? {} : { name, parents: [folder], mimeType: 'application/vnd.google-apps.document' };
  const body = `--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${B}\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}\r\n--${B}--`;
  const r = await call(`${UP}${existing ? '/' + existing : ''}?uploadType=multipart&supportsAllDrives=true&fields=id`, { method: existing ? 'PATCH' : 'POST', headers: { 'Content-Type': `multipart/related; boundary=${B}` }, body });
  if (!r.ok) throw new Error('Drive report upload failed ' + r.status);
}
