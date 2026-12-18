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
  assert.equal((await req(ad, 'POST', '/api/users', { username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' })).s, 200);
  const d=await open('doc','x');
  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,300)])}};
  const day=(n)=>new Date(Date.now()+7*36e5-n*864e5).toISOString().slice(0,10);
  const mk=(hn,date)=>d.evaluate(async([hn,date])=>{const c=mk(hn,['ก','','ข'],'1990-01-01',date,'d1','x',['ออน'],'ออน');return (await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})})).status},[hn,date]);
  await T('วันทำหัตถการ: วันนี้ / ย้อน 1-2 วันได้; ย้อน 3 วัน, อนาคต, ปี 2025, 2027 ไม่ได้ (400)',async()=>{const r=[];for(const [i,dt] of [[0,day(0)],[1,day(1)],[2,day(2)],[3,day(3)],[4,day(-1)],[5,'2025-06-01'],[6,'2027-06-01']])r.push(await mk('4444'+i+'-2-222220',dt));assert.deepEqual(r,[200,200,200,400,400,400,400],JSON.stringify(r))});
  await T('ช่องบังคับที่ยังว่างเป็นสีแดง และไม่มีปุ่มบันทึกร่าง',async()=>{await d.reload();await d.waitForFunction(()=>window.mergeCase&&document.querySelector('#app').children.length);await d.locator('summary',{hasText:'สร้างเคส'}).click();assert.ok(await d.locator('#nhn.bad,#nfirst.bad,#nlast.bad,#ndob.bad').count()>=4);await d.fill('#nfirst','ก');assert.equal(await d.locator('#nfirst.bad').count(),0);const id=await d.evaluate(()=>cases[0].id);await d.evaluate((id)=>{cur=cases.find(c=>c.id===id);tab='dr';render()},id);assert.ok(await d.locator('#f-dr\\.plant.bad,#f-dr\\.imgN.bad').count()>=1);assert.equal(await d.locator('[data-a=draft]').count(),0)});
  console.log(JSON.stringify(R));console.log(errors);await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
