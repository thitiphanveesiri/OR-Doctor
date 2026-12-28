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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,300)])}};
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', 'กบ'), sales: L('ฮิม'), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doca', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' },{ username: 'docb', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' },{ username: 'ceo1', name: 'ซีอีโอ', role: 'ceo', password: 'x' },{ username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' }]) assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);
  const ul=(await req(ad,'GET','/api/users')).j.users||(await req(ad,'GET','/api/users')).j;const uid=n=>ul.find(x=>x.username===n).id;
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const d=await open('doca','x');
  const mkc=async(hn)=>{await d.locator('summary',{hasText:'สร้างเคส'}).click();await d.fill('#nhn',hn);await d.fill('#nfirst','ก');await d.fill('#nlast','ข');await d.fill('#ndob','01011990');await d.check('input[name=nstaff][value="ออน"]');await d.selectOption('#nlead','ออน');await d.click('[data-a=new]');await d.waitForFunction(()=>cur&&cur.id.startsWith('C-'));await settle(d);const id=await d.evaluate(()=>cur.id);await d.evaluate(()=>{cur=null;render()});return id};
  const ids=[await mkc('11111-1-111111'),await mkc('11111-1-111112'),await mkc('11111-1-111113')];
  const idx=await d.evaluate(()=>[CATS.findIndex(c=>/เจาะ/.test(c)),CATS.findIndex(c=>/เก็บกราฟ/.test(c))]);assert.ok(idx[0]>=0&&idx[1]>=0,JSON.stringify(idx));
  const o=await open('orr','x');await o.waitForFunction(()=>cases.length>=3);
  for(const [k,id] of ids.slice(0,2).entries()){await o.evaluate(([id,k,idx])=>{const c=cases.find(c=>c.id===id);cur=c;const p=c.or.p;p[idx[0]]=[{n:'ออน',s:'09:00',e:'10:00'}];if(k===0)p[idx[1]]=[{n:'เอก',s:'10:00',e:'11:00'}];c.or.sent=new Date().toISOString();render()},[id,k,idx]);await settle(o)}
  const month=await d.evaluate(()=>today().slice(0,7));
  const F=(g,p,m='GET',b)=>req(g,m,p,b);
  await T('admin ตั้งค่ามือ+ผู้ดู',async()=>{const rates=Array(10).fill(0);rates[idx[0]]=2000;rates[idx[1]]=500;const r=await F(ad,'/api/fees','PUT',{rates,viewers:[uid('doca'),uid('ceo1')]});assert.equal(r.s,200,JSON.stringify(r));const c=await F(ad,'/api/fees?config=1');assert.equal(c.j.rates[idx[0]],2000);assert.equal(c.j.viewers.length,2)});
  await T('ผู้ดูที่เลือกเห็นสรุป ออน2000x2=4000 เอก500 รวม4500 ไม่นับเคสที่ยังไม่ส่ง',async()=>{const r=await F(d,'/api/fees?month='+month);assert.equal(r.s,200,JSON.stringify(r));console.log(JSON.stringify(r.j));const p=n=>r.j.people.find(x=>x.n===n);assert.equal(p('ออน').c[idx[0]],2);assert.equal(p('ออน').t,4000);assert.equal(p('เอก').t,500);assert.equal(r.j.total,4500);return JSON.stringify([r.j.counted,r.j.waiting])});
  await T('คนไม่ได้เลือก/OR เรียกไม่ได้ และแก้ค่าไม่ได้',async()=>{const b=await open('docb','x');assert.equal((await F(b,'/api/fees?month='+month)).s,403);assert.equal((await F(o,'/api/fees?month='+month)).s,403);assert.equal((await F(b,'/api/fees','PUT',{rates:Array(10).fill(1),viewers:[]})).s,403);assert.equal(await b.evaluate(()=>!!U.fees),false)});
  await T('เลือก OR เป็นผู้ดูไม่ได้ (กรองทิ้ง)',async()=>{const rates=Array(10).fill(0);rates[idx[0]]=2000;rates[idx[1]]=500;const r=await F(ad,'/api/fees','PUT',{rates,viewers:[uid('orr'),uid('doca')]});assert.equal(r.j.viewers.length,1)});
  await T('OR ไม่ได้รับอัตราในข้อมูลที่โหลด',async()=>{const t=await o.evaluate(()=>document.documentElement.innerHTML+JSON.stringify(window.__B||''));assert.ok(!/"rates"|"fees":\{/.test(t))});
  await T('หน้าหมอ: ปุ่มสรุปค่ามือ แสดงชื่อและยอด',async()=>{await d.reload();await d.waitForFunction(()=>window.mergeCase&&document.querySelector('#app').children.length);assert.equal(await d.evaluate(()=>!!U.fees),true);await d.locator('button',{hasText:'สรุปค่ามือ'}).first().click();await d.waitForFunction(()=>/4,000/.test(document.body.innerText),null,{timeout:15000});const t=await d.textContent('#app');assert.ok(/ออน/.test(t)&&/4,500/.test(t),t.slice(0,300))});
  await T('หน้า admin: การ์ดตั้งค่ามือ บันทึกได้',async()=>{await ad.reload();await ad.click('[data-a=atab][data-t=fees]');await ad.waitForSelector('[data-fr]',{timeout:15000});await ad.fill(`[data-fr="${idx[1]}"]`,'600');await ad.click('[data-a=feesave]');await ad.waitForTimeout(1000);assert.equal((await F(ad,'/api/fees?config=1')).j.rates[idx[1]],600)});
  console.log(JSON.stringify(R));console.log(errors);await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
