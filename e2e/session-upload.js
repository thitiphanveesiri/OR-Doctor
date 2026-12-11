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
  await T('อัปโหลดรูปผ่านหน้าจอ (ย่อเป็น JPEG แล้วส่ง) สำเร็จ',async()=>{const r=await d.evaluate(async()=>{const c=mk('10000-0-000004',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});const id=(await x.json()).doc.id;const cv=document.createElement('canvas');cv.width=cv.height=300;cv.getContext('2d').fillRect(0,0,100,100);const png=await new Promise(r=>cv.toBlob(r,'image/png'));const f=new File([png],'a.png',{type:'image/png'});const b=await shrink(f);const u=await fetch('/api/media?case='+id,{method:'POST',headers:{'x-filename':'a.png','content-type':'image/jpeg'},body:b});return [u.status,(await u.json()).url?.slice(0,11)]});assert.equal(r[0],200,JSON.stringify(r));return JSON.stringify(r)});
  await T('ล็อกอินแล้วเรียกใช้งานได้ปกติ (ยังไม่ได้จำลองเว้นหลายวัน)',async()=>{await d.evaluate(()=>fetch('/api/cases'));const r=await req(ad,'GET','/api/users');assert.equal(r.s,200)});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
