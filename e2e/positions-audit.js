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
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', 'กบ'), sales: L('ฮิม'), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' }, { username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' }, { username: 'out', name: 'กบ', role: 'or', staff_name: 'กบ', password: 'x' }, { username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' }, { username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' }])
    assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);

  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const doc = await open('doc', 'x'); const orr = await open('orr', 'x');
  // admin sets ออน to only หยอด/ส่ง/โหลด (4,5,6)
  await ad.reload(); await ad.click('[data-a=atab][data-t=names]'); await ad.waitForSelector('[data-pos]');
  for (const c of [0, 1, 2, 3, 7, 9]) await ad.uncheck(`[data-pos="s.0.${c}"]`);
  await ad.waitForTimeout(1200);
  assert.deepEqual(await ad.evaluate(() => staff[0].pos), [4, 5, 6]); console.log('admin sets positions');
  await doc.reload(); await doc.locator('summary', { hasText: 'สร้างเคส' }).click();
  await doc.fill('#nhn', '12345-6-789012'); await doc.fill('#nfirst', 'ก'); await doc.fill('#nlast', 'ข'); await doc.fill('#ndob', '01011990');
  await doc.check('input[name=nstaff][value="ออน"]'); await doc.check('input[name=nstaff][value="เอก"]'); await doc.selectOption('#nlead', 'ออน');
  await doc.click('[data-a=new]'); await doc.waitForFunction(() => cur && cur.id.startsWith('C-')); await settle(doc);
  await orr.reload(); await orr.waitForFunction(() => typeof cases !== 'undefined' && cases.length); await orr.evaluate(() => { cur = cases[0]; tab = 'or'; render(); });
  const btn = async (i) => orr.locator(`[data-a=addp][data-i="${i}"]`).allTextContents();
  assert.deepEqual(await btn(0), ['+ หมอเอ', '+ เอก']); assert.deepEqual((await btn(4)).sort(), ['+ หมอเอ', '+ ออน', '+ เอก'].sort()); console.log('picker shows only allowed people per position');
  assert.match(await orr.evaluate(() => acts.addp({ dataset: { i: 0, n: 'ออน' } })), /ไม่ได้รับสิทธิ์/);
  // audit view
  await ad.reload(); await ad.click('[data-a=atab][data-t=audit]'); await ad.click('[data-a=audload]'); await ad.waitForSelector('text=สร้างเคส');
  const t = await ad.textContent('#app'); assert.ok(/เข้าสู่ระบบ/.test(t) && /แก้รายชื่อ/.test(t) && /หมอเอ|doc/.test(t)); console.log('admin sees activity log');
  assert.equal((await req(doc, 'GET', '/api/audit')).s, 403); console.log('only admin can read log');
  await ad.screenshot({ path: 'out/x/admin.png', fullPage: true });
  assert.deepEqual(errors, []); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
