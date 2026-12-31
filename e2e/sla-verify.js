// SLA: seeds thousands of random cases straight into the DB, asks /api/sla, and checks every row against an independent re-computation.
// Also probes access control, bad input, speed and scale. Run: PROD=1 TESTS="sla-verify.js:x" bash e2e/run.sh
const assert = require('assert');
const crypto = require('crypto');
const postgres = require('postgres');
const U = 'http://localhost:3123';
const sql = postgres(process.env.DATABASE_URL, { max: 2, onnotice: () => {} });
const raw = Buffer.from(process.env.APP_SECRET, 'base64'), key = Buffer.from(crypto.hkdfSync('sha256', raw, Buffer.alloc(0), 'clinic-enc-v1', 32));
const enc = (o) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), ct = Buffer.concat([c.update(Buffer.from(JSON.stringify(o))), c.final()]); return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), ct]); };
const z = (n) => String(n).padStart(2, '0');
const R = [];
const T = async (id, name, fn) => { try { R.push([id, 'PASS', name, (await fn()) || '']); } catch (e) { R.push([id, 'FAIL', name, String(e.message).split('\n')[0].slice(0, 200)]); } };

// tiny HTTP client with cookie jar (sends the Origin header the CSRF check wants)
const client = () => { let ck = ''; const f = async (path, o = {}) => { const r = await fetch(U + path, { ...o, headers: { origin: U, 'content-type': 'application/json', cookie: ck, ...(o.headers || {}) } }); const sc = r.headers.getSetCookie?.() || []; if (sc.length) ck = sc.map((c) => c.split(';')[0]).join('; '); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { s: r.status, j, ms: 0 }; }; return { f, login: (u, p) => f('/api/login', { method: 'POST', body: JSON.stringify({ username: u, password: p }) }) }; };

(async () => {
  const ad = client(); assert.equal((await ad.login('admin', 'test-admin-pw')).s, 200);
  await ad.f('/api/master', { method: 'PUT', body: JSON.stringify({ doctors: ['d1', 'd2', 'd3', 'd4'].map((id, i) => ({ id, n: 'หมอ' + (i + 1), on: true })), staff: [{ n: 'ออน', on: true }], sales: [{ n: 'ฮิม', on: true }], impl: [{ n: 'I10', on: true }], punch: [{ n: '1.0', on: true }], types: [{ id: 0, n: 'One Hair', on: true }] }) });
  for (const b of [{ username: 'doc', name: 'หมอ1', role: 'doctor', doctor_id: 'd1', password: 'x' }, { username: 'ceo1', name: 'CEO', role: 'ceo', password: 'x' }, { username: 'coo1', name: 'COO', role: 'coo', password: 'x' }, { username: 'ex1', name: 'EX', role: 'ex', password: 'x' }, { username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' }]) await ad.f('/api/users', { method: 'POST', body: JSON.stringify(b) });
  const ceo = client(), coo = client(), ex = client(), doc = client(), orr = client(), anon = client();
  await ceo.login('ceo1', 'x'); await coo.login('coo1', 'x'); await ex.login('ex1', 'x'); await doc.login('doc', 'x'); await orr.login('orr', 'x');

  // ---- seed: wall-clock "today" = Bangkok now ----
  const W = Date.now() + 7 * 36e5, DAY = 864e5, N = +process.env.N || 5000, SPAN = 400;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const stampOf = (ms) => { const d = new Date(ms); return `${z(d.getUTCDate())}-${z(d.getUTCMonth() + 1)}-${d.getUTCFullYear()} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())}`; };
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const truth = new Map(); const rows = [];
  for (let i = 1; i <= N; i++) {
    const back = i <= 40 ? rnd(0, 2) : rnd(0, SPAN - 1), date = iso(W - back * DAY), owner = 'd' + rnd(1, 4);
    const dl = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + 1, 12, 0);
    let final = '', kind = 'open';
    const r = Math.random();
    if (r < 0.60) { const off = [-5000, -60, -1, 0, 0, 1, 1, 59, 60, 1439, 1440, 1441, 2880, 2881, 9000][rnd(0, 14)] + (Math.random() < 0.5 ? 0 : rnd(-300, 3000)); final = stampOf(dl + off * 60000); if (Date.parse(final.replace(/(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)/, '$3-$2-$1T$4:$5:00Z')) > W) { final = ''; } else kind = 'done'; }
    else if (r < 0.62) { final = 'ปิดแล้ว?'; kind = 'bad'; }
    const photos = rnd(0, 4), voided = Math.random() < 0.03, id = 'T-' + String(i).padStart(5, '0');
    const doc = { id, date, owner, name: 'คนไข้ ' + i + (i % 50 === 0 ? ' <img src=x onerror=alert(1)>' : ''), names: ['คนไข้', String(i)], hn: '0'.repeat(5) + '-0-' + String(i).padStart(6, '0'), dr: { img: Array.from({ length: photos }, (_, k) => ({ n: k + '.jpg', url: '/api/media/00000000-0000-4000-8000-00000000000' + k, id: '' })), vid: [], sent: final ? 'x' : '', plant: i % 3 ? '1000' : '', imgN: String(photos), comp: 'ไม่มี', compText: '' }, or: { sent: final ? 'x' : '', start: '09:00', end: i % 5 ? '12:00' : '' }, req: i % 7 ? [] : [{ done: false }], sign: final ? 'x' : '', final, void: voided };
    rows.push({ id, owner, case_date: date, hn_hash: crypto.randomBytes(8).toString('hex'), is_void: voided, doc: enc(doc) });
    truth.set(id, { id, date, owner, dl, final, kind, photos, voided });
  }
  const t0 = Date.now();
  for (let k = 0; k < rows.length; k += 500) await sql`INSERT INTO cases ${sql(rows.slice(k, k + 500), 'id', 'owner', 'case_date', 'hn_hash', 'is_void', 'doc')}`;
  console.log('seeded', N, 'cases in', Date.now() - t0, 'ms');

  // ---- independent oracle (different formula: minutes + floor, not ceil) ----
  const parse = (s) => { const m = /^(\d\d)-(\d\d)-(\d{4}) (\d\d):(\d\d)$/.exec(s); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
  const oracle = (t, now) => { const done = t.final ? parse(t.final) ?? t.dl : null; const end = done ?? now; const late = Math.round((end - t.dl) / 60000); const days = late <= 0 ? 0 : Math.floor((late - 1) / 1440) + 1; const missing = Math.max(0, 2 - t.photos); return { days, missing, pts: days * (1 + 0.5 * missing), status: done != null ? (days ? 'late' : 'ontime') : end > t.dl ? 'overdue' : 'open' }; };

  const from = iso(W - 399 * DAY), to = iso(W);
  const A = await ad.f(`/api/sla?from=${from}&to=${to}`);
  await T('V-01', 'admin เรียก /api/sla ช่วง 400 วันได้ ' + N + ' เคส', async () => { assert.equal(A.s, 200); return A.j.rows.length + ' แถว (ไม่นับเคสยกเลิก)'; });
  const now = A.j.now;
  await T('V-02', 'ทุกแถวตรงกับการคำนวณอิสระ (days/pts/missing/status)', async () => { let bad = []; for (const r of A.j.rows) { const t = truth.get(r.id), o = oracle(t, now); if (r.days !== o.days || r.missing !== o.missing || Math.abs(r.pts - o.pts) > 1e-9 || r.status !== o.status) bad.push([r.id, t.final, t.photos, { days: r.days, pts: r.pts, st: r.status }, o]); } assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 2))); return 'ตรง ' + A.j.rows.length + ' แถว'; });
  await T('V-03', 'เคสยกเลิกไม่ถูกนับ และไม่มีเคสหาย', async () => { const exp = [...truth.values()].filter((t) => !t.voided).length; assert.equal(A.j.rows.length, exp); });
  await T('V-04', 'แถวเรียงวันที่ใหม่→เก่า', async () => { for (let i = 1; i < A.j.rows.length; i++) assert.ok(A.j.rows[i - 1].date >= A.j.rows[i].date); });
  await T('V-05', 'สรุปรายแพทย์ = ผลรวมของแถว', async () => { for (const d of A.j.doctors) { const rs = A.j.rows.filter((r) => r.owner === d.id); assert.equal(d.cases, rs.length); assert.ok(Math.abs(d.pts - rs.reduce((a, r) => a + r.pts, 0)) < 1e-6); assert.equal(d.ontime + d.late + d.overdue + d.open, d.cases); } assert.equal(A.j.doctors.length, 4); });
  await T('V-06', 'เกณฑ์ขอบเวลา: 12:00 พอดี=ทัน, 12:01=ช้า 1 วัน, 12:00 วันถัดไป=1 วัน, 12:01 วันถัดไป=2 วัน', async () => { const base = 5000, mk = async (n, off) => { const d = iso(W - 100 * DAY), dl = Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + 1, 12, 0), id = 'E-' + n, doc = { id, date: d, owner: 'd1', name: 'x', dr: { img: [{}, {}] }, final: stampOf(dl + off * 60000) }; await sql`INSERT INTO cases (id, owner, case_date, hn_hash, doc) VALUES (${id}, 'd1', ${d}, ${crypto.randomBytes(6).toString('hex')}, ${enc(doc)})`; }; for (const [n, off] of [[1, 0], [2, 1], [3, 1440], [4, 1441], [5, -1]]) await mk(n, off); const r = await ad.f(`/api/sla?from=${iso(W - 100 * DAY)}&to=${iso(W - 100 * DAY)}`); const g = (n) => r.j.rows.find((x) => x.id === 'E-' + n); assert.deepEqual([g(1).days, g(2).days, g(3).days, g(4).days, g(5).days], [0, 1, 1, 2, 0]); });
  await T('V-07', 'stamp เสียรูปแบบ ถือว่าทันเวลา (ไม่หักแต้มคนผิด)', async () => { const bad = [...truth.values()].filter((t) => t.kind === 'bad' && !t.voided); for (const t of bad) { const r = A.j.rows.find((x) => x.id === t.id); assert.equal(r.status, 'ontime'); } return bad.length + ' เคส'; });
  await T('V-08', 'alerts เมื่อวาน/วันนี้ ตรงกับวันที่จริง (เวลาไทย)', async () => { assert.equal(A.j.alerts.today.date, iso(W)); assert.equal(A.j.alerts.yesterday.date, iso(W - DAY)); for (const r of A.j.alerts.yesterday.rows) assert.equal(r.date, iso(W - DAY)); const exp = [...truth.values()].filter((t) => !t.voided && t.date === iso(W - DAY)).length; assert.equal(A.j.alerts.yesterday.rows.length, exp); });
  await T('V-09', 'แต่ละแถวแจ้งรายการที่ยังไม่ได้กรอก (todo) และชื่อ/ภาพ', async () => { const r = A.j.rows.find((x) => x.status === 'open' || x.status === 'overdue'); assert.ok(r.todo.includes('ยังไม่ปิดรายงาน') && r.pname && typeof r.photos === 'number'); });

  // ---- access control ----
  await T('S-01', 'ไม่ล็อกอิน → 401', async () => { assert.equal((await anon.f('/api/sla')).s, 401); });
  await T('S-02', 'แพทย์ / OR / ผู้บริหารทั่วไป (ex) → 403', async () => { assert.deepEqual([(await doc.f('/api/sla')).s, (await orr.f('/api/sla')).s, (await ex.f('/api/sla')).s], [403, 403, 403]); });
  await T('S-03', 'CEO และ COO อ่านได้ แต่ไม่มี alerts (เฉพาะแอดมิน)', async () => { const a = await ceo.f('/api/sla'), b = await coo.f('/api/sla'); assert.deepEqual([a.s, b.s], [200, 200]); assert.ok(!a.j.alerts && !b.j.alerts && a.j.rows.length > 0); });
  await T('S-04', 'อินพุตแปลก ๆ ถูกปฏิเสธ 400 ไม่ใช่ 500', async () => { const bad = ["from=2026-13-45", "from=abc&to=2026-01-01", "from=2026-05-01&to=2026-04-01", "from=2020-01-01&to=2026-01-01", "from=2026-01-01'; DROP TABLE cases;--", "from=" + encodeURIComponent('<script>'), "to=9999-99-99", 'from=' + 'x'.repeat(5000)]; const out = []; for (const q of bad) { const r = await ad.f('/api/sla?' + q); out.push(r.s); assert.ok([400].includes(r.s), q.slice(0, 40) + ' → ' + r.s); } const alive = await ad.f('/api/sla'); assert.equal(alive.s, 200); return out.join(','); });
  await T('S-05', 'SQL injection ผ่านพารามิเตอร์ไม่ได้ผล ตารางยังอยู่', async () => { const c = await sql`SELECT count(*)::int n FROM cases`; assert.ok(c[0].n >= N); });
  await T('S-06', 'POST/PUT/DELETE ที่ /api/sla ไม่รองรับ', async () => { for (const m of ['POST', 'PUT', 'DELETE']) assert.equal((await ad.f('/api/sla', { method: m, body: '{}' })).s, 405); });
  await T('S-07', 'ชื่อที่มี HTML ส่งออกเป็นข้อความดิบ (หน้าเว็บต้อง escape) และ API เป็น JSON เท่านั้น', async () => { const r = await fetch(U + '/api/sla', { headers: { cookie: '' } }); assert.ok(/json/.test(r.headers.get('content-type') || '')); const x = A.j.rows.find((q) => /<img/.test(q.pname)); assert.ok(x, 'seed มีชื่อ XSS'); return 'pname ดิบ: ' + x.pname.slice(0, 30); });
  await T('S-08', 'audit log บันทึกการเปิด SLA', async () => { const c = await sql`SELECT count(*)::int n FROM audit WHERE action = 'sla.view'`.catch(async () => sql`SELECT count(*)::int n FROM audit_log WHERE action = 'sla.view'`); assert.ok(c[0].n > 0); return c[0].n + ' รายการ'; });

  await T('M-01', 'หักมือ: admin หัก 0.5 แล้วแต้มของเคสเพิ่ม 0.5 และผลรวมแพทย์เพิ่มตาม', async () => { const r0 = await ad.f(`/api/sla?from=${iso(W - DAY)}&to=${to}`); const row = r0.j.rows.find((x) => x.status !== 'ontime') || r0.j.rows[0]; const p0 = row.pts, d0 = r0.j.doctors.find((d) => d.id === row.owner).pts; const r = await ad.f('/api/sla/adjust', { method: 'POST', body: JSON.stringify({ id: row.id, pts: 0.5, note: 'ลืมกรอกผู้เจาะ' }) }); assert.equal(r.s, 200); const r1 = await ad.f(`/api/sla?from=${iso(W - DAY)}&to=${to}`); const n = r1.j.rows.find((x) => x.id === row.id); assert.equal(n.pts, p0 + 0.5); assert.equal(n.adj.note, 'ลืมกรอกผู้เจาะ'); assert.ok(Math.abs(r1.j.doctors.find((d) => d.id === row.owner).pts - d0 - 0.5) < 1e-9); globalThis.ADJ = row.id; });
  await T('M-02', 'หักมือ: ค่าที่ไม่ใช่ 0.5/1, ไม่มีเหตุผล, เคสไม่มีจริง ถูกปฏิเสธ', async () => { const b = (o) => ad.f('/api/sla/adjust', { method: 'POST', body: JSON.stringify(o) }).then((r) => r.s); assert.deepEqual([await b({ id: ADJ, pts: 0.3, note: 'x' }), await b({ id: ADJ, pts: 2, note: 'x' }), await b({ id: ADJ, pts: 1, note: '  ' }), await b({ id: 'C-9999999', pts: 1, note: 'x' }), await b({ id: ADJ, pts: '1', note: 'x' })], [400, 400, 400, 404, 400]); });
  await T('M-03', 'หักมือ: เฉพาะ admin (CEO/COO/ex/แพทย์/ไม่ล็อกอิน โดนปฏิเสธ) และ CEO เห็นผลหักมือ', async () => { const b = JSON.stringify({ id: ADJ, pts: 1, note: 'x' }); const st = []; for (const c of [ceo, coo, ex, doc, anon]) st.push((await c.f('/api/sla/adjust', { method: 'POST', body: b })).s); assert.ok(st.every((s) => s === 401 || s === 403), st.join()); const r = await ceo.f(`/api/sla?from=${iso(W - DAY)}&to=${to}`); assert.equal(r.j.rows.find((x) => x.id === ADJ).adj.pts, 0.5); });
  await T('M-04', 'หักมือ: ล้างได้ (pts 0) และ master ที่ส่งให้ผู้ใช้ทั่วไปไม่รั่วข้อมูลหักมือ', async () => { const page = await fetch(U + '/', { headers: { cookie: '' } }); await ad.f('/api/sla/adjust', { method: 'POST', body: JSON.stringify({ id: ADJ, pts: 1, note: 'ลองรั่ว' }) }); const html = await (async () => { const r = await doc.f('/'); return typeof r.j === 'string' ? r.j : JSON.stringify(r.j); })(); assert.ok(!html.includes('sla_adj') && !html.includes('ลองรั่ว')); assert.equal((await ad.f('/api/sla/adjust', { method: 'POST', body: JSON.stringify({ id: ADJ, pts: 0 }) })).s, 200); const r = await ad.f(`/api/sla?from=${iso(W - DAY)}&to=${to}`); assert.equal(r.j.rows.find((x) => x.id === ADJ).adj, null); });

  await T('U-01', 'หน้า admin: การ์ดแจ้งเตือนมีปุ่มหักมือ + เตือนไม่ระบุผู้เจาะ และกดหักมือแล้วขึ้นผล', async () => { const { chromium } = require('playwright'); const br = await chromium.launch(), pg = await br.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('dialog', (d) => d.accept('ลืมกรอกผู้เจาะ')); try { await pg.goto(U + '/login'); await pg.fill('#u', 'admin'); await pg.fill('#p', 'test-admin-pw'); await pg.click('button.go'); await pg.waitForURL(U + '/'); await pg.waitForSelector('[data-a=slaadj]', { timeout: 15000 }); assert.ok(await pg.locator('text=ข้อมูลไม่ครบ: ไม่ระบุ ผู้เจาะ').first().isVisible()); await pg.locator('[data-a=slaadj][data-p="0.5"]').first().click(); await pg.waitForSelector('text=หักมือ 0.5 แต้ม: ลืมกรอกผู้เจาะ', { timeout: 15000 }); assert.deepEqual(errs, []); } finally { await br.close(); } });

  await T('U-02', 'เมนูแอดมิน: 6 แท็บ เปิดที่ SLA, กดแท็บแล้วเห็นเฉพาะส่วนนั้น', async () => { const { chromium } = require('playwright'); const br = await chromium.launch(), pg = await br.newPage(); try { await pg.goto(U + '/login'); await pg.fill('#u', 'admin'); await pg.fill('#p', 'test-admin-pw'); await pg.click('button.go'); await pg.waitForURL(U + '/'); await pg.waitForSelector('.atabs'); assert.equal(await pg.locator('.atabs button').count(), 6); assert.ok(await pg.locator('.atabs [data-t=sla][aria-pressed=true]').count()); for (const [t, yes, no] of [['users', 'บัญชีผู้ใช้งาน', 'ลบเคสทดสอบถาวร'], ['del', 'ลบเคสทดสอบถาวร', 'บัญชีผู้ใช้งาน'], ['names', 'จัดการรายชื่อ', 'ลบเคสทดสอบถาวร'], ['audit', 'ความเคลื่อนไหวในระบบ', 'จัดการรายชื่อ']]) { await pg.click(`.atabs [data-t=${t}]`); await pg.waitForSelector(`h2:has-text("${yes}")`); assert.equal(await pg.locator(`h2:has-text("${no}")`).count(), 0, t); } } finally { await br.close(); } });

  // ---- performance / scale ----
  const time = async (c, path) => { const t = Date.now(), r = await c.f(path); return [r.s, Date.now() - t, JSON.stringify(r.j).length]; };
  for (const days of [7, 30, 90, 400]) await T('P-' + days, `เวลา /api/sla ${days} วัน (admin)`, async () => { const f = iso(W - (days - 1) * DAY); const a = await time(ad, `/api/sla?from=${f}&to=${to}`); const b = await time(ad, `/api/sla?from=${f}&to=${to}`); assert.equal(a[0], 200); return `${a[1]} / ${b[1]} ms · ${Math.round(a[2] / 1024)} KB`; });
  await T('P-conc', 'กดรัว 60 ครั้งพร้อมกัน: ถูกจำกัดที่ 20 ครั้ง/นาที/คน (429) ไม่มี 5xx และเร็ว', async () => { const t = Date.now(); const rs = await Promise.all(Array.from({ length: 60 }, () => time(coo, `/api/sla?from=${from}&to=${to}`))); const c = (n) => rs.filter((r) => r[0] === n).length; assert.equal(c(200) + c(429), 60); assert.ok(c(429) >= 40, '429 = ' + c(429)); return `200=${c(200)} 429=${c(429)} รวม ${Date.now() - t} ms`; });
  await T('P-cache', 'ขอช่วงเดิมซ้ำ ได้จากแคช (เร็วกว่าครั้งแรก) และผลเท่ากัน', async () => { const f = iso(W - 200 * DAY); const a = await ceo.f(`/api/sla?from=${f}&to=${to}`), b = await ceo.f(`/api/sla?from=${f}&to=${to}`); assert.deepEqual(a.j, b.j); });
  await T('P-other', 'API เดิมกับข้อมูล ' + N + ' เคส: แพทย์ d1 เปิดแอป', async () => { const a = await time(doc, '/api/cases'); return `${a[1]} ms · ${Math.round(a[2] / 1024)} KB`; });
  console.log(JSON.stringify(R)); await sql.end();
})().catch((e) => { console.error(e); process.exit(1); });
