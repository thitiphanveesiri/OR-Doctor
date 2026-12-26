const { chromium } = require('playwright');
const assert = require('assert');
const U = 'http://localhost:3123';
(async () => {
  const br = await chromium.launch();
  const errors = [];
  const open = async (u, p) => {
    const c = await br.newContext(); const g = await c.newPage();
    g.on('pageerror', (e) => errors.push(u + ': ' + e.message));
    await g.goto(U + '/login'); await g.waitForLoadState('networkidle');
    await g.fill('#u', u); await g.fill('#p', p); await g.click('button.go');
    await g.waitForURL(U + '/'); await g.waitForFunction(() => window.mergeCase && document.querySelector('#app').children.length);
    return g;
  };
  const req = (g, method, path, body) => g.evaluate(async ([m, p, b]) => { const r = await fetch(p, { method: m, headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) }); return { s: r.status, j: await r.json() }; }, [method, path, body]);

  const ad = await open('admin', 'test-admin-pw');
  const L = (...n) => n.map((x) => ({ n: x, on: true }));
  await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }], staff: L('ออน'), sales: L('ฮิม'), impl: L('I10'), punch: L('1.0'), types: ['One Hair'].map((n, id) => ({ id, n, on: true })) });
  await req(ad, 'POST', '/api/users', { username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' });
  const d = await open('doc', 'x'); const R = []; const T = async (id, n, f) => { try { R.push([id, 'PASS', n, await f() || '']); } catch (e) { R.push([id, 'FAIL', n, String(e.message).slice(0, 300)]); } };
  await d.locator('summary', { hasText: 'สร้างเคส' }).click(); await d.fill('#nhn', '123456789012'); await d.fill('#nfirst', 'ก'); await d.fill('#nlast', 'ข'); await d.fill('#ndob', '01011990'); await d.check('input[name=nstaff][value="ออน"]'); await d.selectOption('#nlead', 'ออน'); await d.click('[data-a=new]'); await d.waitForFunction(() => cur && cur.id.startsWith('C-'));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const up = async (sel, n) => { await d.setInputFiles(sel, { name: n, mimeType: 'image/png', buffer: png }); await d.waitForTimeout(1500); };
  await T('PS-01', 'มี 2 ช่อง: Before และ After', async () => { assert.ok(await d.locator('#m-img').count() && await d.locator('#m-img-after').count()); });
  await T('PS-05', 'เซิร์ฟเวอร์ปฏิเสธส่งบันทึกที่ไม่มีภาพครบ แม้ข้ามหน้าจอ', async () => { const r = await d.evaluate(async () => { const doc = JSON.parse(JSON.stringify(cur)); doc.dr.sent = '26-12-2026 10:00'; doc.dr.plant = '100'; doc.dr.imgN = '0'; doc.dr.img = [{ n: 'b.jpg', url: '/api/media/00000000-0000-4000-8000-000000000001', id: '', t: 'before' }]; const r = await fetch('/api/cases/' + cur.id, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ doc, v: ver.get(cur.id) }) }); return [r.status, (await r.json()).error]; }); assert.equal(r[0], 400, JSON.stringify(r)); assert.ok(/Before และ After/.test(r[1]), r[1]); });
  await T('PS-02', 'ยังไม่มีภาพ: ส่งบันทึกแพทย์ไม่ได้ ข้อความบอกว่าขาดช่องไหน', async () => { await d.evaluate(() => { cur.dr.plant = '100'; cur.dr.imgN = '0'; render(); }); assert.ok(/ต้องมีภาพ Before/.test(await d.textContent('#app'))); const m = await d.evaluate(() => acts.senddr({})); assert.ok(/Before \(ช่อง 1\) และ After \(ช่อง 2\)/.test(m), String(m)); });
  await T('PS-03', 'อัปช่อง 1 อย่างเดียว: ยังส่งไม่ได้ ขาด After', async () => { await up('#m-img', 'b.png'); await d.waitForFunction(() => cur.dr.img.length === 1); await d.evaluate(() => { cur.dr.imgN = String(cur.dr.img.length); render(); }); const m = await d.evaluate(() => acts.senddr({})); assert.ok(/After \(ช่อง 2\)/.test(m) && !/Before \(/.test(m), String(m)); assert.equal(await d.evaluate(() => cur.dr.img[0].t), 'before'); });
  await T('PS-04', 'อัปช่อง 2: ภาพถูกติดป้าย After และส่งได้', async () => { await up('#m-img-after', 'a.png'); await d.waitForFunction(() => cur.dr.img.length === 2); await d.evaluate(() => { cur.dr.imgN = String(cur.dr.img.length); render(); }); assert.deepEqual(await d.evaluate(() => cur.dr.img.map((f) => f.t)), ['before', 'after']); await d.evaluate(() => acts.senddr({})); const m = await d.evaluate(() => acts.senddr({})); assert.ok(!m, String(m)); await d.waitForTimeout(1500); assert.ok(await d.evaluate(() => !!cur.dr.sent)); });
  await T('PS-06', 'ช่อง 1 รับภาพเดียว: อัปใบที่ 2 ถูกปฏิเสธ, ช่อง 2 ได้ถึง 8', async () => { const before = await d.evaluate(() => cur.dr.img.length); await up('#m-img', 'b2.png'); assert.equal(await d.evaluate(() => cur.dr.img.filter((f) => f.t === 'before').length), 1); assert.ok(/ช่อง 1 ใส่ได้ภาพเดียว/.test(await d.textContent('#msg'))); assert.equal(await d.locator('#m-img').getAttribute('multiple'), null); assert.ok(await d.locator('#m-img-after').getAttribute('multiple') !== null); });
  await T('PS-07', 'เซิร์ฟเวอร์ปฏิเสธ Before เกิน 1 ภาพ', async () => { const r = await d.evaluate(async () => { const doc = JSON.parse(JSON.stringify(cur)); const f = (n) => ({ n, url: '/api/media/00000000-0000-4000-8000-00000000000' + n, id: '', t: 'before' }); doc.dr.img = [f(1), f(2)]; const r = await fetch('/api/cases/' + cur.id, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ doc, v: ver.get(cur.id) }) }); return [r.status, (await r.json()).error]; }); assert.equal(r[0], 400, JSON.stringify(r)); });
  console.log(JSON.stringify(R)); await br.close();
})().catch(e => { console.error(e); process.exit(1); });
