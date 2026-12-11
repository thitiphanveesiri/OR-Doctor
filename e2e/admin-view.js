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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,220)])}};
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true}]});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000005',['สมชาย','','ใจดี'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');c.dr.comment='ข้อความลับของหมอ';const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await T('admin ดูข้อมูลเคสได้ (API) แต่แก้/ลบ/เซ็นไม่ได้',async()=>{const g=await req(ad,'GET','/api/cases/'+id);assert.equal(g.s,200);assert.equal(g.j.doc.name,'สมชาย ใจดี');const p=await req(ad,'PUT','/api/cases/'+id,{v:1,doc:g.j.doc});assert.ok(p.s>=400,'PUT '+p.s);assert.equal((await req(ad,'GET','/api/cases/C-9999')).s,404);});
  await T('บทบาทอื่นเรียก GET เคสรายตัวผ่านแอดมินไม่ได้ (403)',async()=>{assert.equal((await req(d,'GET','/api/cases/'+id)).s,403)});
  await T('หน้าแอดมิน: กด "ดูข้อมูล" เห็นเคสแบบอ่านอย่างเดียว กลับได้',async()=>{await ad.reload();await ad.waitForFunction(()=>typeof ADCASES!=='undefined'&&ADCASES);const b=ad.locator('[data-a=adview]').first();await b.click();await ad.waitForFunction(()=>!!cur);const t=await ad.textContent('#app');assert.ok(/สมชาย ใจดี/.test(t));assert.ok(/ข้อความลับของหมอ/.test(await ad.evaluate(()=>[...document.querySelectorAll('#app textarea,#app input')].map(e=>e.value).join('|')+document.body.innerText)));const live=await ad.evaluate(()=>[...document.querySelectorAll('#app input:not([disabled]):not([type=hidden]),#app textarea:not([disabled]),#app select:not([disabled])')].map(e=>e.id||e.name||e.className).slice(0,6));assert.equal(live.length,0,JSON.stringify(live));await ad.click('[data-a=back]');assert.ok(await ad.locator('[data-a=adview]').count()>0)});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
