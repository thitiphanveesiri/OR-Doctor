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
  const id=await mkc('22222-2-222222');
  await T('CR-01','เวลาจบ OR ตั้งอัตโนมัติจากผู้ปิดแผล + ช่องล็อก',async()=>{await d.evaluate(()=>{cur.or.start='09:00';cur.or.p[9]=[{n:'ออน',s:'10:00',e:'11:30'}];tab='or';render()});await settle(d);assert.equal(await d.evaluate(()=>cur.or.end),'11:30');assert.ok(/ตั้งอัตโนมัติ/.test(await d.textContent('#app')))});
  await T('CR-02','ปิดรายงานผ่าน API ก่อนส่งฟอร์มครบ → 400',async()=>{const g=await req(d,'GET','/api/cases/'+id);const r=await req(d,'PUT','/api/cases/'+id,{v:g.j.v,doc:{...g.j.doc,final:'x'}});assert.equal(r.s,400)});
  await T('CR-03','ส่งบันทึกแพทย์ต้องผ่านหน้าตรวจสอบก่อน',async()=>{await d.evaluate(()=>{tab='dr';cur.dr.plant='100';cur.dr.img=[{n:'b.jpg',url:'/api/media/00000000-0000-4000-8000-000000000001',id:'',t:'before'},{n:'a.jpg',url:'/api/media/00000000-0000-4000-8000-000000000002',id:'',t:'after'}];cur.dr.imgN='2';render()});const a=await d.evaluate(()=>{acts.senddr({});return !!cur.dr.sent});assert.equal(a,false);await d.evaluate(()=>render());assert.ok(await d.locator('.cfbox').count());const b=await d.evaluate(()=>{acts.senddr({});return !!cur.dr.sent});assert.equal(b,true)});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
