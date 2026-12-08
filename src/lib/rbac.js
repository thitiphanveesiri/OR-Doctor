const httpError = (status, message) => Object.assign(new Error(message), { status });

// What each role may see and write. Enforced here on the server; the browser UI only mirrors it.
export const emptyDr = () => ({ holes: '', got: '', plant: '', comment: '', comp: 'ไม่มี', compText: '', img: [], vid: [], sent: '' });
const CASE_FIELDS = ['hn', 'names', 'name', 'dob', 'date', 'age', 'lead', 'team', 'void', 'sale'];
const MEDIA_URL = /^\/api\/media\/[0-9a-f-]{36}$/;

// COO / CEO (and the older generic 'ex' role) share the same executive rights: read-only access to every case and the dashboard.
export const EXEC_ROLES = ['ex', 'coo', 'ceo'];
export const isExec = (u) => EXEC_ROLES.includes(u.role);

// Every clinical user reads every case. Filling needs to be the owner doctor, the team lead or in the case team.
export const canRead = (u) => isExec(u) || u.role === 'or' || u.role === 'doctor';
export const isOwner = (u, doc) => u.role === 'doctor' && doc.owner === u.doctor_id;
export const isMember = (u, doc) => (u.role === 'doctor' || u.role === 'or') && (isOwner(u, doc) || (!!u.person && (!!doc.team?.includes(u.person) || doc.lead === u.person)));
export const canEdit = (u, doc) => !doc.void && isMember(u, doc) && (isOwner(u, doc) || !doc.final);

const validAdj = (a) => typeof a?.why === 'string' && !!a.g && Object.values(a.g).every((r) => Array.isArray(r) && r.every((v) => v === null || Number.isInteger(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function appendOnly(old, incoming, what) {
  incoming = Array.isArray(incoming) ? incoming : [];
  if (!same(incoming.slice(0, old.length), old)) throw httpError(409, `${what} แก้ย้อนหลังไม่ได้`);
  return old.concat(incoming.slice(old.length));
}

function clean(doc) {
  for (const k of ['img', 'vid']) doc.dr[k] = (doc.dr[k] || []).filter((f) => typeof f?.url === 'string' && MEDIA_URL.test(f.url)).map((f) => ({ n: String(f.n || '').slice(0, 120), url: f.url, id: f.url.slice(-36) }));
  return doc;
}

// Returns the new stored document, or throws 403/409. `old` is the full stored doc.
export function applyWrite(u, old, inc) {
  if (old.void) throw httpError(409, 'เคสนี้ถูกยกเลิกแล้ว');
  if (!isMember(u, old)) throw httpError(403, 'กรอกได้เฉพาะเคสที่คุณอยู่ในทีม');
  const out = structuredClone(old);
  if (isOwner(u, old)) {
    for (const k of Object.keys(inc)) if (!['id', 'owner', 'created', 'log', 'edits', 'req', 'line', 'adj'].includes(k)) out[k] = inc[k];
    out.req = Array.isArray(inc.req) ? inc.req : old.req; // owner marks requests done
    out.line = inc.line ?? old.line;
    if (!inc.sign) delete out.sign; // an edit after signing removes the signature
  } else {
    if (old.final) throw httpError(403, 'รายงานปิดแล้ว');
    if (!old.or?.sent) out.or = inc.or;
    // only the owner submits the doctor record; only a doctor account enters the plant count
    out.dr = { ...old.dr, ...inc.dr, sent: old.dr?.sent || '', plant: u.role === 'doctor' ? inc.dr?.plant ?? old.dr?.plant : old.dr?.plant };
    if (u.role === 'or') {
      const oldReq = old.req || [], incReq = Array.isArray(inc.req) ? inc.req : [];
      if (!same(incReq.slice(0, oldReq.length), oldReq)) throw httpError(403, 'ไม่มีสิทธิ์แก้การแจ้งเดิม');
      out.req = oldReq.concat(incReq.slice(oldReq.length).map((r) => ({ ...r, done: '' })));
    }
    if (u.person === old.lead) for (const k of CASE_FIELDS) if (k in inc) out[k] = inc[k];
    // the doctor signed different data (signing itself stays with the owner)
    if (['or', 'dr', ...CASE_FIELDS].some((k) => !same(out[k], old[k]))) delete out.sign;
  }
  if (old.adj || inc.adj) { // graft adjustments: add only, never rewrite
    out.adj = appendOnly(old.adj || [], inc.adj ?? old.adj, 'การปรับกราฟต์');
    if (!out.adj.slice((old.adj || []).length).every(validAdj)) throw httpError(400, 'การปรับกราฟต์ไม่ถูกต้อง');
    if (!isOwner(u, old) && !same(out.adj, old.adj || [])) delete out.sign;
  }
  out.log = appendOnly(old.log || [], inc.log, 'ประวัติ');
  out.edits = appendOnly(old.edits || [], inc.edits, 'ประวัติการแก้ไข');
  out.id = old.id; out.owner = old.owner;
  return clean(out);
}

// New cases: the server fixes owner and strips fields the creator may not set.
export function newCase(u, inc, validDoctorIds) {
  const d = structuredClone(inc);
  if (u.role === 'doctor') d.owner = u.doctor_id;
  else if (u.role === 'or') { if (!validDoctorIds.includes(d.owner)) throw httpError(400, 'ไม่พบแพทย์ผู้ดูแลเคส'); d.dr = emptyDr(); }
  else throw httpError(403, 'ไม่มีสิทธิ์');
  d.dr = { ...emptyDr(), ...d.dr, img: [], vid: [], sent: '' };
  d.or = { ...(d.or || {}), sent: '' };
  Object.assign(d, { final: '', req: [], rev: [], edits: [], log: Array.isArray(d.log) ? d.log.slice(0, 1) : [] });
  delete d.sign; delete d.void; delete d.adj;
  return d;
}

export const validCore = (d) =>
  d && typeof d === 'object' && Array.isArray(d.team) && !!d.dr && Array.isArray(d.or?.p) && d.or.p.every(Array.isArray) && !!d.or.g && /^\d{5}-\d-\d{6}$/.test(d.hn) && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && typeof d.owner === 'string' && JSON.stringify(d).length < 1_000_000;
