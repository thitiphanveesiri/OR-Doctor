import { httpError } from './api';

// What each role may see and write. Enforced here on the server; the browser UI only mirrors it.
export const emptyDr = () => ({ holes: '', got: '', plant: '', comment: '', comp: 'ไม่มี', compText: '', img: [], vid: [], sent: '' });
const CASE_FIELDS = ['hn', 'names', 'name', 'dob', 'date', 'age', 'lead', 'team', 'void', 'sale'];
const MEDIA_URL = /^\/api\/media\/[0-9a-f-]{36}$/;

// COO / CEO (and the older generic 'ex' role) share the same executive rights: read-only access to every case and the dashboard.
export const EXEC_ROLES = ['ex', 'coo', 'ceo'];
export const isExec = (u) => EXEC_ROLES.includes(u.role);

export const canRead = (u, row) => isExec(u) || u.role === 'or' || (u.role === 'doctor' && row.owner === u.doctor_id);

// OR staff never receive the doctor's clinical section or doctor-only history lines.
export function viewDoc(u, doc) {
  if (u.role !== 'or') return doc;
  const d = structuredClone(doc);
  d.dr = { ...emptyDr(), comp: '', sent: doc.dr?.sent || '' };
  d.rev = [];
  d.log = (d.log || []).filter((l) => !l.includes(' · [แพทย์] '));
  d.edits = (d.edits || []).filter((e) => e.side !== 'dr');
  return d;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function appendOnly(oldVisible, oldFull, incoming, what) {
  incoming = Array.isArray(incoming) ? incoming : [];
  if (!same(incoming.slice(0, oldVisible.length), oldVisible)) throw httpError(409, `${what} แก้ย้อนหลังไม่ได้`);
  return oldFull.concat(incoming.slice(oldVisible.length));
}

function clean(doc) {
  for (const k of ['img', 'vid']) doc.dr[k] = (doc.dr[k] || []).filter((f) => typeof f?.url === 'string' && MEDIA_URL.test(f.url)).map((f) => ({ n: String(f.n || '').slice(0, 120), url: f.url, id: f.url.slice(-36) }));
  return doc;
}

// Returns the new stored document, or throws 403/409. `old` is the full stored doc.
export function applyWrite(u, old, inc) {
  if (old.void) throw httpError(409, 'เคสนี้ถูกยกเลิกแล้ว');
  const out = structuredClone(old);
  const vis = viewDoc(u, old);
  if (u.role === 'doctor') {
    if (old.owner !== u.doctor_id) throw httpError(403, 'ไม่มีสิทธิ์');
    for (const k of Object.keys(inc)) if (!['id', 'owner', 'created', 'log', 'edits', 'req', 'line'].includes(k)) out[k] = inc[k];
    out.req = Array.isArray(inc.req) ? inc.req : old.req; // doctor marks requests done
    out.line = inc.line ?? old.line;
  } else if (u.role === 'or') {
    if (old.final) throw httpError(403, 'รายงานปิดแล้ว');
    if (!old.or?.sent) out.or = inc.or;
    if (!same(out.or, old.or)) delete out.sign; // the doctor signed different data
    const oldReq = old.req || [], incReq = Array.isArray(inc.req) ? inc.req : [];
    if (!same(incReq.slice(0, oldReq.length), oldReq)) throw httpError(403, 'ไม่มีสิทธิ์แก้การแจ้งเดิม');
    out.req = oldReq.concat(incReq.slice(oldReq.length).map((r) => ({ ...r, done: '' })));
    if (u.staff_name && u.staff_name === old.lead) {
      for (const k of CASE_FIELDS) if (k in inc) out[k] = inc[k];
      if (old.sign && !inc.sign) delete out.sign;
    }
  } else throw httpError(403, 'ไม่มีสิทธิ์');
  out.log = appendOnly(vis.log || [], old.log || [], inc.log, 'ประวัติ');
  out.edits = appendOnly(vis.edits || [], old.edits || [], inc.edits, 'ประวัติการแก้ไข');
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
  delete d.sign; delete d.void;
  return d;
}

export const validCore = (d) =>
  d && typeof d === 'object' && /^\d{5}-\d-\d{6}$/.test(d.hn) && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && typeof d.owner === 'string' && JSON.stringify(d).length < 300_000;
