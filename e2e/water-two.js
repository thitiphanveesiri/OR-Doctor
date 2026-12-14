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

  const R=[];globalThis.__=0;const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,240)])}};
  const mr=await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true,pos:[7]},{n:'เอก',on:true,pos:[0,8]},{n:'กบ',on:true,pos:[0]}],sales:[{n:'ฮิม',on:true}],impl:[{n:'I10',on:true}],punch:[{n:'1.0',on:true}],types:[['1-Hair',1],['2-Hair',2],['3-Hair',3],['4-Hair',4],['Partial',0],['อื่นๆ',0]].map(([n,h],id)=>({id,n,h:h||undefined,on:true}))});
  assert.equal(mr.s,200,JSON.stringify(mr));const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  await T('ตำแหน่งเก่า 8 (ผู้ปิดแผล) ถูกย้ายเป็น 9 และ 8 ใหม่ตามสิทธิ์ผู้ฉีดน้ำ',async()=>{const r=await d.evaluate(()=>[staff.find(x=>x.n==='เอก').pos,okPos('ออน',8),okPos('ออน',9),okPos('เอก',9),okPos('เอก',8),okPos('กบ',8)]);assert.deepEqual(r,[[0,9],true,false,true,false,false],JSON.stringify(r))});
  await T('เคสเก่า 9 รายการ: ผู้ปิดแผลเดิมไปอยู่ช่อง 9 และ 8 ว่าง; เซิร์ฟเวอร์กันคนไม่มีสิทธิ์',async()=>{const r=await d.evaluate(async()=>{const c=mk('10000-0-000008',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน','กบ'],'ออน');c.or.p=c.or.p.slice(0,9);c.or.p[8]=[{n:'ออน',qty:'',s:'',e:''}];const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});const j=await x.json();const id=j.doc.id;const raw=j.doc.or.p.length;const o=JSON.parse(JSON.stringify(j.doc));padP(o);const keep=[o.or.p.length,o.or.p[8].length,o.or.p[9][0]?.n];o.or.p[8]=[{n:'ออน',qty:'',s:'',e:''}];o.or.p[9]=o.or.p[9];const ok=await fetch('/api/cases/'+id,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({v:j.v??1,doc:o})});o.or.p[8]=[{n:'กบ',qty:'',s:'',e:''}];const bad=await fetch('/api/cases/'+id,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({v:(await ok.json()).v??2,doc:o})});return [raw,keep,ok.status,bad.status]});assert.deepEqual(r[1],[10,0,'ออน'],JSON.stringify(r));assert.equal(r[2],200,JSON.stringify(r));assert.equal(r[3],403,JSON.stringify(r))});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
