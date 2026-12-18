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
  const XS=()=>'x';const R=[];const T=async(id,n,f)=>{try{R.push([id,'PASS',n,await f()||''])}catch(e){R.push([id,'FAIL',n,String(e.message).slice(0,300)])}};
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', XS('S')), sales: L('ฮิม', XS('P')), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' },{ username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' },{ username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' },{ username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' },{ username: 'out', name: 'เอก', role: 'or', staff_name: 'เอก', password: 'x' },{ username: 'ceo1', name: XS('U'), role: 'ceo', password: 'x' },{ username: 'ex1', name: 'ex', role: 'ex', password: 'x' },{ username: 'twofa', name: 'ทูเอฟเอ', role: 'ceo', password: 'x' }]) assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const d=await open('doc','x');
  const mkc=async(hn)=>{await d.locator('summary',{hasText:'สร้างเคส'}).click();await d.fill('#nhn',hn);await d.fill('#nfirst','สมชาย');await d.fill('#nlast','ทดสอบ');await d.fill('#ndob','01011990');await d.check('input[name=nstaff][value="ออน"]');await d.selectOption('#nlead','ออน');await d.click('[data-a=new]');await d.waitForFunction(()=>cur&&cur.id.startsWith('C-'));await settle(d);const id=await d.evaluate(()=>cur.id);return id};
  await T('TOAST-01','แจ้งเตือนผิดพลาดหายเองใน ~9 วิ',async()=>{await d.evaluate(()=>say('ทดสอบ error'));assert.equal(await d.textContent('#msg'),'ทดสอบ error');await d.waitForFunction(()=>!msg.textContent,null,{timeout:13000})});
  await T('TOAST-02','คลิกที่แจ้งเตือนแล้วหายทันที',async()=>{await d.evaluate(()=>say('ทดสอบ 2'));await d.click('#msg');assert.equal(await d.textContent('#msg'),'')});
  await T('TOAST-03','ข้อความใหม่ไม่ถูกลบด้วยตัวจับเวลาของข้อความเก่า',async()=>{await d.evaluate(()=>say('เก่า'));await d.waitForTimeout(6000);await d.evaluate(()=>say('ใหม่'));await d.waitForTimeout(5000);assert.equal(await d.textContent('#msg'),'ใหม่')});
  await T('TOAST-04','session หมดอายุ → เด้งไปหน้า login',async()=>{await req(d,'POST','/api/logout');await d.evaluate(()=>{api('/api/cases').catch(()=>{})});await d.waitForURL(/\/login/,{timeout:8000})});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
