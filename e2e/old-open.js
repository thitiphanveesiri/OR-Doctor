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

  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' },{ username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' },{ username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' }]) assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);
  const d=await open('doc','x');
  const old=new Date(Date.now()-200*864e5).toISOString().slice(0,10), recent=new Date().toISOString().slice(0,10);
  const mk=(hn,date)=>d.evaluate(async([hn,date])=>{const c=mk(hn,['ก','','ข'],'1990-01-01',date,'d1','x',['ออน'],'ออน');return (await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})})).status},[hn,date]);
  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,300)])}};
  const s1=await mk('22222-2-222221',old), s2=await mk('22222-2-222222',recent);
  const ids=async(g,q='')=>(await req(g,'GET','/api/cases'+q)).j.cases.map(c=>c.doc.date);
  await T('เคส 200 วันที่แล้วที่ยังไม่ปิด ต้องขึ้นตอนเปิดแอป (หมอเจ้าของ + หัวหน้าแพทย์)',async()=>{assert.equal(s1,200,'create '+s1+' '+s2);const c=await open('chief','x');for(const g of [d,c]){const l=await ids(g);assert.ok(l.includes(old),'old open case missing: '+l)}});
  await T('หมอคนอื่นไม่เห็นเคสเก่าของหมอเอ',async()=>{const o=await open('doc2','x');assert.ok(!(await ids(o)).includes(old))});
  await T('วันทำหัตถการ: ปี 2025 (ก่อนธ.ค.) และปี 2027 สร้างไม่ได้ (400) แต่ ธ.ค.ปีก่อนได้',async()=>{const y=new Date().getFullYear();const r=[];for(const dt of [`${y-1}-11-30`,`${y+1}-01-01`,`${y-1}-12-01`])r.push(await mk('3333'+r.length+'-2-222223',dt));assert.deepEqual(r,[400,400,200],JSON.stringify(r))});
  await T('กดแสดงเคสเก่า ไม่ขึ้น [object Promise] และปุ่มหายไป',async()=>{await d.reload();await d.waitForFunction(()=>window.mergeCase&&document.querySelector('#app').children.length);await d.click('[data-a=older]');await d.waitForFunction(()=>!document.querySelector('[data-a=older]'),null,{timeout:10000});assert.ok(!/\[object Promise\]/.test(await d.textContent('#app')))});
  await T('เคสที่ OR/แพทย์ส่งแล้วแต่ยังปิดไม่ได้: ในรายการบอกสิ่งที่ยังขาด',async()=>{const t=await d.evaluate(()=>{const c=cases[0];c.dr.sent='x';c.or.sent='x';c.final='';return todo(c).map(x=>x[0]).join('|')});assert.match(t,/ยังปิดไม่ได้: /)});
  console.log(JSON.stringify(R));console.log(errors);await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
