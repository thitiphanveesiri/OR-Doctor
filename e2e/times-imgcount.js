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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,260)])}};
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true},{n:'เอก',on:true}],sales:[{n:'ฮิม',on:true}],impl:[{n:'I10',on:true}],punch:[{n:'1.0',on:true}],types:[['1-Hair',1],['2-Hair',2],['3-Hair',3],['4-Hair',4],['Partial',0],['อื่นๆ',0]].map(([n,h],id)=>({id,n,h:h||undefined,on:true}))});
  await req(ad,'POST','/api/users',{username:'orr',name:'ออน',role:'or',staff_name:'ออน',password:'x'});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000011',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน','เอก'],'ออน');const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await d.reload();await d.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await d.evaluate(id=>{cur=cases.find(c=>c.id===id);cur.dr.plant='10';tab='dr';render()},id);
  await T('หมอ: ไม่กรอกจำนวนภาพ ส่งบันทึกแพทย์ไม่ได้',async()=>{const m=await d.evaluate(()=>acts.senddr({}));assert.ok(/จำนวนภาพ/.test(m),String(m))});
  await T('หมอ: กรอก 3 แต่อัป 0 → ขึ้นไม่ตรงกัน, ในรายการเคสมีแท็ก, ส่งบันทึกไม่ได้ (บล็อก)',async()=>{await d.evaluate(()=>{cur.dr.imgN='3';render()});assert.ok(/ไม่ตรงกัน: แพทย์ระบุ 3 ภาพ · อัปโหลดแล้ว 0 ภาพ/.test(await d.textContent('#app')));const f=await d.evaluate(()=>imgFlag(cur));assert.ok(/ภาพไม่ตรง 0\/3/.test(f),f);const m=await d.evaluate(()=>acts.senddr({}));assert.ok(/ส่งไม่ได้: แพทย์ระบุ 3 ภาพ แต่อัปโหลดแล้ว 0 ภาพ/.test(String(m)),String(m));assert.ok(await d.evaluate(()=>!cur.dr.sent))});
  await T('หมอ: กรอก 0 ตรงกับ 0 ภาพ → ✓ ตรงกัน และส่งได้',async()=>{await d.evaluate(()=>{cur.dr.img=[{n:'b.jpg',url:'/api/media/00000000-0000-4000-8000-000000000001',id:'',t:'before'},{n:'a.jpg',url:'/api/media/00000000-0000-4000-8000-000000000002',id:'',t:'after'}];cur.dr.imgN='2';render()});assert.ok(/✓ ตรงกัน/.test(await d.textContent('#app')));await d.evaluate(()=>acts.senddr({}));const m=await d.evaluate(()=>acts.senddr({}));assert.ok(!m,String(m));assert.ok(await d.evaluate(()=>!!cur.dr.sent))});
  await T('รายงานรวมแสดงจำนวนภาพที่ระบุ/อัปจริง',async()=>{await d.evaluate(()=>{tab='rep';render()});assert.ok(/จำนวนภาพ \(แพทย์ระบุ \/ อัปโหลดจริง\)/.test(await d.textContent('#app')))});
  await d.waitForTimeout(1500);
  const o=await open('orr','x');await o.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await o.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='or';render()},id);
  await T('OR: เพิ่มคนที่ 1 ได้, ยังไม่ลงเวลา → เพิ่มคนที่ 2 ไม่ได้',async()=>{const a=await o.evaluate(()=>acts.addp({dataset:{i:'4',n:'ออน'}}));assert.ok(!a,String(a));assert.equal(await o.evaluate(()=>cur.or.p[4].length),1);const b=await o.evaluate(()=>acts.addp({dataset:{i:'5',n:'เอก'}}));assert.ok(/ลงเวลาเริ่ม–จบของ ออน/.test(String(b)),String(b));assert.equal(await o.evaluate(()=>cur.or.p[5].length),0)});
  await T('OR: ลงเวลาครบแล้วเพิ่มคนต่อไปได้',async()=>{await o.evaluate(()=>{cur.or.start='09:00';cur.or.end='15:00';cur.or.p[4][0].s='09:30';cur.or.p[4][0].e='10:30'});const b=await o.evaluate(()=>acts.addp({dataset:{i:'5',n:'เอก'}}));assert.ok(!b,String(b))});
  await T('OR: ส่งบันทึก OR ไม่ได้ถ้ามีคนที่ยังไม่ลงเวลา',async()=>{const m=await o.evaluate(()=>{cur.or.p[5][0].s='';cur.or.p[5][0].e='';return acts.sendor({})});assert.ok(/ยังไม่ได้ลงเวลาเริ่ม–จบของ เอก/.test(String(m)),String(m))});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
