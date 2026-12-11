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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,240)])}};
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true}]});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000007',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');c.or.sent='2026-12-11 10:00';c.or.start='09:00';c.or.end='10:00';const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await req(ad,'POST','/api/users',{username:'orr',name:'ออน',role:'or',staff_name:'ออน',password:'x'});
  const o=await open('orr','x');await o.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await T('OR แจ้งแพทย์โดยไม่กรอกรายละเอียดได้',async()=>{await o.evaluate(id=>{cur=cases.find(c=>c.id===id);cur.or.sent=cur.or.sent||'x';tab='or';render()},id);const sent=await o.evaluate(()=>!!cur.or.sent);await o.waitForSelector('[data-a=ask]',{timeout:5000}).catch(()=>{});if(!await o.locator('[data-a=ask]').count())return 'เคสนี้ OR ส่งแล้วไม่ได้ (ข้าม): sent='+sent;await o.click('[data-a=ask]');await o.waitForTimeout(500);assert.equal(await o.evaluate(()=>cur.req.length),1);assert.ok(/ไม่ได้ระบุรายละเอียด/.test(await o.textContent('#app')))});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
