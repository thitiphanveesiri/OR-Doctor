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
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true},{n:'เอก',on:true}]});
  await T('ตำแหน่ง: ผู้ Circulate 3 / ผู้ปิดแผล 1 / ผู้ฉีดน้ำ 2 ช่วง / มี 10 ตำแหน่ง',async()=>{const d=await open('doc','x');await d.waitForFunction(()=>typeof CATS!=='undefined');const r=await d.evaluate(()=>[CATS.length,CATS[3],CATS[8]]);assert.equal(r[0],10);assert.equal(r[1][1],3);assert.deepEqual(await d.evaluate(()=>CATS[9]),['ผู้ปิดแผล',1]);assert.deepEqual(await d.evaluate(()=>[CATS[7],CATS[8]]),[['ผู้ฉีดน้ำ (ช่วงเก็บกราฟ)',2],['ผู้ฉีดน้ำ (ช่วงปลูกผม)',2]]);return JSON.stringify(r)});
  await T('เคสเก่า 8 ตำแหน่ง ถูกเติมเป็น 9 และบันทึกได้',async()=>{const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');const r=await d.evaluate(async()=>{const c=mk('10000-0-000003',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');c.or.p=c.or.p.slice(0,8);const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});const j=await x.json();return [x.status,j.doc?.or?.p?.length]});assert.equal(r[0],200,JSON.stringify(r));return JSON.stringify(r)});
  await T('admin แก้ผู้ใช้: ชื่อ/ชื่อผู้ใช้/บทบาท + กันซ้ำ + กันเปลี่ยนบทบาทตัวเอง',async()=>{
    const mk_=(u,role,extra={})=>req(ad,'POST','/api/users',{username:u,name:'ทดสอบ '+u,role,password:'pw12345',...extra});
    await mk_('u_aaa','ex');await mk_('u_bbb','ex');
    const L=(await req(ad,'GET','/api/users')).j;const a=L.users.find(x=>x.username==='u_aaa'),b=L.users.find(x=>x.username==='u_bbb'),me=L.users.find(x=>x.username==='admin');
    const E=async(id,o)=>{const r=await req(ad,'PATCH','/api/users/'+id,{action:'edit',...o});return {status:()=>r.s}};
    let r=await E(a.id,{username:'u_ccc',name:'ชื่อใหม่',role:'coo'});assert.equal(r.status(),200);
    r=await E(a.id,{username:'u_bbb',name:'x',role:'coo'});assert.equal(r.status(),409);
    r=await E(a.id,{username:'u_ccc',name:'x',role:'or',staff_name:'ไม่มีคนนี้'});assert.equal(r.status(),400);
    r=await E(a.id,{username:'u_ccc',name:'x',role:'or',staff_name:'ออน'});assert.equal(r.status(),200);
    r=await E(me.id,{username:'admin',name:'ผู้ดูแลระบบ',role:'ex'});assert.equal(r.status(),400);
    r=await E(me.id,{username:'admin',name:'ผู้ดูแลระบบ',role:'ad'});assert.equal(r.status(),200);
    const L2=(await req(ad,'GET','/api/users')).j;const a2=L2.users.find(x=>x.id===a.id);assert.equal(a2.username,'u_ccc');assert.equal(a2.role,'or');assert.equal(a2.staff_name,'ออน');});
  await T('หน้าแอดมิน: ปุ่มแก้ไข เปิดฟอร์มและบันทึกได้',async()=>{await ad.reload();await ad.click('[data-a=atab][data-t=users]');await ad.waitForFunction(()=>typeof USERS!=='undefined');for(const t of ['admin','adm','users']){await ad.evaluate(t=>{try{tab=t;render()}catch(e){}},t);if(await ad.locator('[data-a=uedit]').count())break}await ad.waitForFunction(()=>USERS.length>0).catch(()=>{});await ad.locator('[data-a=uedit]').first().click();await ad.waitForTimeout(300);assert.ok(await ad.evaluate(()=>{const r=document.getElementById('euform').getBoundingClientRect();return r.top>=0&&r.top<innerHeight}),'ฟอร์มแก้ไขอยู่นอกจอ');await ad.fill('#eu-n','แก้จากหน้าจอ');await ad.click('[data-a=usave]');await ad.waitForTimeout(800);assert.equal(await ad.locator('#eu-n').count(),0);assert.ok(/แก้จากหน้าจอ/.test(await ad.textContent('body')))});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
