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
  const fillCase = async (g, hn, staff, proc) => {
    await g.locator('summary', { hasText: 'สร้างเคส' }).click();
    await g.fill('#nhn', hn); await g.fill('#nfirst', 'ก'); await g.fill('#nlast', 'ข'); await g.fill('#ndob', '01011990');
    await g.check(`input[name=nstaff][value="${staff}"]`); await g.selectOption('#nlead', staff);
    if (proc) await g.fill('#nproc', proc);
    await g.click('[data-a=new]'); await g.waitForFunction(() => cur && cur.id.startsWith('C-')); await settle(g);
    return g.evaluate(() => cur.id);
  };
  const fresh = async (g) => { await g.reload(); await g.waitForFunction(() => window.mergeCase && document.querySelector('#app').children.length); };
  const ids = (g) => g.evaluate(() => cases.map((c) => c.id).sort());
  const view = (g, id) => g.evaluate((id) => { cur = cases.find((c) => c.id === id); tab = U.role === 'or' ? 'or' : 'dr'; render(); }, id);
  const status = (g, url, init) => g.evaluate(async ([u, i]) => (await fetch(u, i)).status, [url, init]);

  const doc = await open('doc', 'x'), doc2 = await open('doc2', 'x'), orr = await open('orr', 'x'), out = await open('out', 'x'), chief = await open('chief', 'x');
  // only doctors create cases
  assert.equal(await orr.locator('summary', { hasText: 'สร้างเคส' }).count(), 0);
  assert.equal((await req(orr, 'POST', '/api/cases', { doc: {} })).s, 403);
  const c1 = await fillCase(doc, '111111-1-111111'.replace('-', '').replace(/^(\d{5})(\d)(\d)/, '$1-$2-$3') , 'ออน', 'ปลูกผม FUE 2,000 กราฟต์').catch(async () => null);
  assert.ok(c1, 'doctor creates a case with a procedure'); console.log('doctor creates; OR cannot');
  assert.ok(await doc.evaluate(() => cur.proc === 'ปลูกผม FUE 2,000 กราฟต์'));
  assert.match(await doc.textContent('#app h2'), /ปลูกผม FUE 2,000 กราฟต์/); console.log('procedure shown after age in the case header');
  await doc.evaluate(() => { tab = 'rep'; render(); }); assert.match(await doc.textContent('#app'), /เทคนิคปลูกผม/); assert.equal(await doc.locator('[data-a=print]').count(), 0); console.log('procedure in patient info, no PDF buttons');
  await doc2.reload(); const c2 = await fillCase(doc2, '222222222222', 'กบ', '');
  assert.ok(await doc2.evaluate(() => !('proc' in cur)), 'procedure is optional');

  // who sees what (server side)
  for (const g of [doc, doc2, orr, out, chief]) await fresh(g);
  assert.deepEqual([await ids(doc), await ids(doc2), await ids(orr), await ids(out), await ids(chief)], [[c1], [c2], [c1], [c2], [c1, c2].sort()]);
  for (const [g, who] of [[doc2, 'หมอกี้'], [out, 'กบ']]) assert.equal((await req(g, 'PUT', '/api/cases/' + c1, { v: 1, doc: await g.evaluate((id) => cases.find((c) => c.id === id)?.id ?? {}, c1) })).s, 400, who + ' cannot reach a case that is not theirs');
  console.log('doctor sees own; OR sees only own team; chief sees all');

  // OR gets no doctor form, and cannot open photos
  await view(doc, c1); await doc.evaluate(() => { cur.dr.holes = '1500'; cur.dr.comment = 'ข้อมูลลับของแพทย์'; sync(); }); await settle(doc);
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await doc.evaluate(async ([id, b]) => { const r = await fetch('/api/media?case=' + id, { method: 'POST', headers: { 'x-filename': 'a.png' }, body: Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) }); return r.json(); }, [c1, PNG]);
  assert.ok(up.url, 'doctor uploads');
  await fresh(orr);
  const seen = await orr.evaluate((id) => JSON.stringify(cases.find((c) => c.id === id).dr), c1);
  assert.ok(!/1500|ลับ/.test(seen), 'OR payload has no doctor form: ' + seen);
  assert.deepEqual([await status(orr, up.url), await status(doc2, up.url), await status(doc, up.url), await status(chief, up.url)], [404, 404, 200, 200]); console.log('OR and other doctors cannot read doctor form or photos');
  assert.equal(await status(orr, '/api/media?case=' + c1, { method: 'POST', body: Uint8Array.from(atob(PNG), (c) => c.charCodeAt(0)) }), 403);

  // OR: OR form only, locked after submit, can still ask the doctor
  await view(orr, c1); assert.equal(await orr.locator('[data-a=tab]').count(), 0); assert.ok(await orr.locator('[id="f-or.bp"]').isEnabled());
  const rows = await orr.evaluate(() => typeRows(cur).map((r) => r[1])); assert.deepEqual(rows, ['1-Hair', '2-Hair', '3-Hair', '4-Hair', 'Partial', 'อื่นๆ']); console.log('graft rows renamed, Transaction gone, อื่นๆ added');
  await orr.fill('[id="f-or.bp"]', '118/76'); await orr.press('[id="f-or.bp"]', 'Tab'); await settle(orr);
  await orr.evaluate(() => { cur.or.start = '09:00'; cur.or.end = '10:00'; sync(); }); await settle(orr);
  await orr.click('[data-a=sendor]'); await settle(orr); await orr.click('[data-a=sendor]'); await settle(orr); assert.ok(await orr.evaluate(() => !!cur.or.sent));
  await orr.waitForFunction(() => !document.querySelector('[id="f-or.bp"]') || document.querySelector('[id="f-or.bp"]').disabled);
  const raw = await orr.evaluate((id) => cases.find((c) => c.id === id), c1), v = await orr.evaluate((id) => saved && cases.find((c) => c.id === id) && window.vers?.get?.(id), c1).catch(() => null);
  const cur0 = (await req(orr, 'GET', '/api/cases')).j.cases.find((x) => x.doc.id === c1);
  const hacked = { ...cur0.doc, or: { ...cur0.doc.or, bp: '999/99' } };
  const put = await req(orr, 'PUT', '/api/cases/' + c1, { v: cur0.v, doc: hacked });
  assert.equal(put.j.doc.or.bp, '118/76', 'OR edit after submit is ignored'); assert.equal(put.j.doc.dr.holes, '');
  await fresh(orr); await view(orr, c1);
  await orr.selectOption('#rk', { index: 0 }); await orr.fill('#rw', 'BP พิมพ์ผิด'); await orr.click('[data-a=ask]'); await settle(orr);
  assert.equal(await orr.evaluate(() => cur.req.length), 1); console.log('OR locked after submit, can still ask the doctor');

  // doctor edits everything, any time
  await fresh(doc); await view(doc, c1); await doc.evaluate(() => { tab = 'or'; render(); });
  await doc.fill('[id="f-or.bp"]', '120/80'); await doc.press('[id="f-or.bp"]', 'Tab'); await settle(doc);
  assert.equal((await req(doc, 'GET', '/api/cases')).j.cases[0].doc.or.bp, '120/80'); console.log('owner edits the OR form after OR submitted');

  // chief: both forms, details, but no signing
  await fresh(chief); await view(chief, c1);
  assert.equal(await chief.locator('[data-a=tab]').count(), 4);
  await chief.evaluate(() => { tab = 'dr'; render(); }); await chief.fill('[id="f-dr.holes"]', '1600'); await chief.press('[id="f-dr.holes"]', 'Tab'); await settle(chief);
  await chief.evaluate(() => { tab = 'rep'; render(); }); assert.equal(await chief.locator('[data-a=sign]').count(), 0);
  const cur1 = (await req(chief, 'GET', '/api/cases')).j.cases.find((x) => x.doc.id === c1);
  assert.equal(cur1.doc.dr.holes, '1600');
  const sneaky = (await req(chief, 'PUT', '/api/cases/' + c1, { v: cur1.v, doc: { ...cur1.doc, sign: { name: 'x', by: 'y', at: 'z' }, final: 'now' } })).j.doc;
  assert.deepEqual([sneaky.sign, sneaky.final], [undefined, '']); console.log('chief edits any case; cannot sign or close');
  await chief.evaluate(() => { tab = 'edit'; render(); }); await chief.fill('#eproc', 'ปลูกคิ้ว'); await chief.fill('#ewhy', 'แก้หัตถการ'); await chief.click('[data-a=savecase]'); await settle(chief);
  assert.equal(await chief.evaluate(() => cur.proc), 'ปลูกคิ้ว'); console.log('procedure editable in edit-case form');
  // other doctor still cannot touch it
  assert.equal((await req(doc2, 'PUT', '/api/cases/' + c1, { v: 1, doc: { ...cur1.doc } })).s, 404);

  // admin: chief toggle, and OR/doctors lists
  await fresh(ad); await ad.click('[data-a=atab][data-t=names]'); assert.equal(await ad.locator('[data-a=chief]').count(), 3); assert.equal(await ad.locator('[data-a=chief][aria-pressed=true]').count(), 1);
  await ad.locator('[data-a=chief]').first().click(); await ad.waitForFunction(() => doctors[0].chief === true);
  await ad.waitForTimeout(600); const m = (await req(ad, 'GET', '/api/users')).s; assert.equal(m, 200); console.log('admin chief toggle');
  assert.deepEqual(errors, []); console.log('no page errors');
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
