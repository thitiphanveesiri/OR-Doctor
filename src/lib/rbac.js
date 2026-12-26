const httpError = (status, message) => Object.assign(new Error(message), { status });

// What each role may see and write. Enforced here on the server; the browser UI only mirrors it.
export const emptyDr = () => ({ holes: '', got: '', plant: '', imgN: '', comment: '', comp: 'ไม่มี', compText: '', img: [], vid: [], sent: '' });
const CASE_FIELDS = ['hn', 'names', 'name', 'dob', 'date', 'age', 'lead', 'team', 'void', 'sale', 'proc'];
const MEDIA_URL = /^\/api\/media\/[0-9a-f-]{36}$/;

// COO / CEO (and the older generic 'ex' role) share the same executive rights: read-only access to every case and the dashboard.
export const EXEC_ROLES = ['ex', 'coo', 'ceo'];
export const isExec = (u) => EXEC_ROLES.includes(u.role);

// Who sees what. A doctor sees own cases; the chief doctor (a doctor flagged in the admin list) sees and edits every case;
// OR staff see only the cases they are in, and only the OR form. Executives read all.
export const isChief = (u) => u.role === 'doctor' && !!u.chief;
const inTeam = (u, doc) => !!u.person && (!!doc.team?.includes(u.person) || doc.lead === u.person);
export const isOwner = (u, doc) => u.role === 'doctor' && doc.owner === u.doctor_id;
export const canRead = (u, doc) => isExec(u) || u.role === 'ad' || isChief(u) || isOwner(u, doc) || (u.role === 'or' && inTeam(u, doc));
// the doctor side: both forms, the case details, files. Owner or chief.
export const canWriteDoctor = (u, doc) => !doc.void && (isOwner(u, doc) || isChief(u));
// OR staff fill the OR form of their own cases until they submit it; after that only the doctor side can change anything
export const canEdit = (u, doc) => canWriteDoctor(u, doc) || (!doc.void && u.role === 'or' && inTeam(u, doc) && !doc.or?.sent && !doc.final);

// What an OR user may receive: no doctor form, doctor edit history, revisions or LINE log
export const scrub = (u, doc) => (u.role === 'or' ? { ...doc, dr: { ...emptyDr(), sent: doc.dr?.sent || '' }, edits: [], rev: [], line: [] } : doc);

const validAdj = (a) => typeof a?.why === 'string' && !!a.g && Object.values(a.g).every((r) => Array.isArray(r) && r.every((v) => v === null || Number.isInteger(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function appendOnly(old, incoming, what) {
  incoming = Array.isArray(incoming) ? incoming : [];
  if (!same(incoming.slice(0, old.length), old)) throw httpError(409, `${what} แก้ย้อนหลังไม่ได้`);
  return old.concat(incoming.slice(old.length));
}

function clean(doc) {
  for (const k of ['img', 'vid']) doc.dr[k] = (doc.dr[k] || []).filter((f) => typeof f?.url === 'string' && MEDIA_URL.test(f.url)).map((f) => ({ n: String(f.n || '').slice(0, 120), url: f.url, id: f.url.slice(-36), ...(f.t === 'before' || f.t === 'after' ? { t: f.t } : {}) }));
  return doc;
}

// Returns the new stored document, or throws 403/409. `old` is the full stored doc.
// Cases saved with 9 lists (before ผู้ฉีดน้ำ ช่วงปลูกผม became slot 8) get an empty list there; ผู้ปิดแผล moves to slot 9
export const padLists = (p) => { p = [...p]; if (p.length === 9) p.splice(8, 0, []); while (p.length < 10) p.push([]); return p; };
// Saved position ticks used 8 for ผู้ปิดแผล before it moved to 9; slot 8 (the 2nd water phase) is never ticked, it follows slot 7
export const fixPos = (pos) => (Array.isArray(pos) ? [...new Set(pos.map((n) => (n === 8 ? 9 : n)))] : pos);
export function applyWrite(u, old, inc, posOf = {}) {
  if (old.or?.p?.length < 10) old = { ...old, or: { ...old.or, p: padLists(old.or.p) } }; // cases saved before the newest positions (ผู้ปิดแผล, ผู้ฉีดน้ำ ช่วงปลูกผม) existed
  if (old.void) throw httpError(409, 'เคสนี้ถูกยกเลิกแล้ว');
  const doctorSide = canWriteDoctor(u, old);
  if (!doctorSide && !(u.role === 'or' && inTeam(u, old))) throw httpError(403, 'ไม่มีสิทธิ์แก้เคสนี้');
  const out = structuredClone(old);
  if (doctorSide) {
    const own = isOwner(u, old); // signing, closing and reopening stay with the owner doctor
    const skip = ['id', 'owner', 'created', 'log', 'edits', 'req', 'line', 'adj', ...(own ? [] : ['sign', 'final', 'rev'])];
    for (const k of Object.keys(inc)) if (!skip.includes(k)) out[k] = inc[k];
    out.req = Array.isArray(inc.req) ? inc.req : old.req; // the doctor marks requests done
    out.line = inc.line ?? old.line;
    if ((out.dr?.img || []).filter((f) => f.t === 'before').length > 1) throw httpError(400, 'ช่อง 1 (Before) ใส่ได้ภาพเดียว');
    if (out.dr?.sent && !old.dr?.sent && !['before', 'after'].every((k) => out.dr.img?.some((f) => f.t === k))) throw httpError(400, 'ต้องมีภาพ Before และ After อย่างน้อยอย่างละ 1 ภาพก่อนส่งบันทึกแพทย์');
    if (out.final && !old.final && !(out.dr?.sent && out.or?.sent)) throw httpError(400, 'ต้องส่งบันทึกแพทย์และ OR ให้ครบก่อนปิดรายงาน');
    if (own ? !inc.sign : ['or', 'dr', ...CASE_FIELDS].some((k) => !same(out[k], old[k]))) delete out.sign; // an edit after signing removes the signature
  } else {
    if (old.final) throw httpError(403, 'รายงานปิดแล้ว');
    const oldReq = old.req || [], incReq = Array.isArray(inc.req) ? inc.req : [];
    if (!same(incReq.slice(0, oldReq.length), oldReq)) throw httpError(403, 'ไม่มีสิทธิ์แก้การแจ้งเดิม');
    out.req = oldReq.concat(incReq.slice(oldReq.length).map((r) => ({ ...r, done: '' }))); // asking the doctor for a fix is all OR may do after submitting
    if (!old.or?.sent) out.or = inc.or;
    if (old.or?.sent) inc = { ...inc, adj: old.adj };
    inc = { ...inc, edits: old.edits }; // OR never receives the edit history, so it cannot send it back
    if (!same(out.or, old.or)) delete out.sign;
  }
  if (old.adj || inc.adj) { // graft adjustments: add only, never rewrite
    out.adj = appendOnly(old.adj || [], inc.adj ?? old.adj, 'การปรับกราฟต์');
    if (!out.adj.slice((old.adj || []).length).every(validAdj)) throw httpError(400, 'การปรับกราฟต์ไม่ถูกต้อง');
    if (!isOwner(u, old) && !same(out.adj, old.adj || [])) delete out.sign;
  }
  out.log = appendOnly(old.log || [], inc.log, 'ประวัติ');
  out.edits = appendOnly(old.edits || [], inc.edits, 'ประวัติการแก้ไข');
  out.id = old.id; out.owner = old.owner;
  // someone newly put on a position must be allowed to do it (names not in posOf, or with no list, may do any)
  out.or?.p?.forEach((list, i) => list.forEach((r) => {
    if (old.or?.p?.[i]?.some((x) => x.n === r.n)) return; // people already on the case stay as they are
    if (posOf[r.n] && !posOf[r.n].includes(i === 8 ? 7 : i)) throw httpError(403, `${r.n} ไม่ได้รับสิทธิ์ทำตำแหน่งนี้`);
  }));
  return clean(out);
}

// New cases: only a doctor creates one. The server fixes the owner and strips fields the creator may not set.
export function newCase(u, inc) {
  if (u.role !== 'doctor') throw httpError(403, 'แพทย์เท่านั้นที่สร้างเคสได้');
  const d = structuredClone(inc);
  d.owner = u.doctor_id;
  d.dr = { ...emptyDr(), ...d.dr, img: [], vid: [], sent: '' };
  d.or = { ...(d.or || {}), sent: '' };
  Object.assign(d, { final: '', req: [], rev: [], edits: [], log: Array.isArray(d.log) ? d.log.slice(0, 1) : [] });
  delete d.sign; delete d.void; delete d.adj;
  return d;
}

export const validCore = (d) =>
  d && typeof d === 'object' && Array.isArray(d.team) && !!d.dr && Array.isArray(d.or?.p) && d.or.p.every(Array.isArray) && !!d.or.g && /^\d{5}-\d-\d{6}$/.test(d.hn) && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && /^\d{4}-\d{2}-\d{2}$/.test(d.dob) && d.dob <= d.date && Array.isArray(d.names) && !!String(d.names[0] ?? '').trim() && !!String(d.names[2] ?? '').trim() && typeof d.owner === 'string' && JSON.stringify(d).length < 1_000_000;

// Procedure date: today or up to 2 days back, never ahead (Bangkok time). Same rule as public/app/logic.js.
// E2E_ANY_DATE is set only by the test harness so tests can create old cases.
export const dateOk = (d, now = new Date(Date.now() + 7 * 36e5)) => { if (process.env.E2E_ANY_DATE) return true; const t = now.toISOString().slice(0, 10); return d >= new Date(Date.parse(t) - 2 * 864e5).toISOString().slice(0, 10) && d <= t; };
