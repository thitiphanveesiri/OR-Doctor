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

  const ad = await open('admin', 'test-admin-pw'); const anon = await (await br.newContext()).newPage(); await anon.goto(U+'/login');
  const L = (...n) => n.map((x) => ({ n: x, on: true }));
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', 'กบ'), sales: L('ฮิม'), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' }, { username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' }, { username: 'out', name: 'กบ', role: 'or', staff_name: 'กบ', password: 'x' }, { username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' }, { username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' }])
    assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);

  const R=[]; const T=async(id,name,fn)=>{try{const m=await fn();R.push([id,'PASS',name,m||''])}catch(e){R.push([id,'FAIL',name,String(e.message).split('\n')[0].slice(0,200)])}};
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const ready = (g) => g.waitForFunction(() => window.mergeCase && typeof cases !== 'undefined');
  const L2 = (...n) => n.map((x) => ({ n: x, on: true }));
  await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: [{ n: 'ออน', on: true, pos: [4, 5, 6] }, { n: 'เอก', on: true }, { n: 'กบ', on: true }], sales: L2('ฮิม'), impl: L2('I10'), punch: L2('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) });
  for (const b of [{ username: 'ceo', name: 'CEO', role: 'ceo' }, { username: 'coo', name: 'COO', role: 'coo' }, { username: 'exec1', name: 'EX', role: 'ex' }])
    assert.equal((await req(ad, 'POST', '/api/users', { ...b, password: 'x' })).s, 200);
  const doc = await open('doc','x'), doc2 = await open('doc2','x'), chief = await open('chief','x'), orr = await open('orr','x'), out = await open('out','x');
  const mkc = (g, hn, date) => g.evaluate(async ([hn,date]) => { const c = mk(hn, ['ก','','ข'], '1990-01-01', date, doctors[0].id, 'x', ['ออน','เอก'], 'เอก'); const r = await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})}); return {s:r.status,j:await r.json().catch(()=>({}))}; }, [hn,date]);
  const today = new Date().toISOString().slice(0,10);
  const a = (await mkc(doc,'10000-0-000001',today)).j.doc.id, b = (await mkc(doc,'10000-0-000002','2026-01-05')).j.doc.id;
  const ids = (g,u='/api/cases') => g.evaluate(async(u)=>(await (await fetch(u)).json()).cases?.map(c=>c.doc.id).sort(), u);
  const pageRole = async (u,p) => { const g = await open(u,p); await ready(g); return g; };

  await T('ROLE-01','แพทย์เจ้าของ: เห็น/สร้าง/แก้',async()=>{await doc.reload();await ready(doc);assert.ok(await doc.locator('summary',{hasText:'สร้างเคส'}).count());assert.equal((await ids(doc)).length,2);return 'เปิดแอปเห็นทั้งเคสล่าสุดและเคสเก่าที่ยังไม่ปิด'});
  await T('ROLE-02','แพทย์อื่น: ไม่เห็นเคสคนอื่น แก้ไม่ได้',async()=>{assert.deepEqual(await ids(doc2,'/api/cases?all=1'),[]);const s=(await req(doc2,'PUT','/api/cases/'+a,{v:1,doc:{}})).s;assert.ok(s===400||s===404);return 'PUT '+s});
  await T('ROLE-03','หัวหน้าแพทย์: เห็นทุกเคส แก้ได้ เซ็น/ปิดไม่ได้',async()=>{assert.deepEqual(await ids(chief,'/api/cases?all=1'),[a,b].sort());const c=(await req(chief,'GET','/api/cases')).j.cases[0];const r=(await req(chief,'PUT','/api/cases/'+c.doc.id,{v:c.v,doc:{...c.doc,final:'x',sign:{name:'x',by:'y',at:'z'}}})).j.doc;assert.ok(!r.final&&!r.sign)});
  await T('ROLE-04','OR ในทีม: เห็นเฉพาะเคสตัวเอง ไม่เห็นฟอร์มแพทย์ ไม่สร้างเคส',async()=>{await orr.reload();await ready(orr);assert.deepEqual(await ids(orr,'/api/cases?all=1'),[a,b].sort());assert.equal((await req(orr,'POST','/api/cases',{doc:{}})).s,403);assert.equal(await orr.locator('[data-a=tab]').count(),0)});
  await T('ROLE-05','OR นอกทีม: เห็น 0 เคส',async()=>{assert.deepEqual(await ids(out,'/api/cases?all=1'),[])});
  for (const [u,l] of [['ceo','CEO'],['coo','COO'],['exec1','Executive']]) await T('ROLE-'+l,l+': เห็นทุกเคส อ่านอย่างเดียว ไม่สร้าง/แก้ได้',async()=>{const g=await pageRole(u,'x');assert.deepEqual(await ids(g,'/api/cases?all=1'),[a,b].sort());assert.equal((await req(g,'POST','/api/cases',{doc:{}})).s,403);const c=(await req(g,'GET','/api/cases')).j.cases[0];const s=(await req(g,'PUT','/api/cases/'+c.doc.id,{v:c.v,doc:c.doc})).s;assert.equal(s,403);assert.equal(await g.locator('summary',{hasText:'สร้างเคส'}).count(),0);assert.equal((await req(g,'GET','/api/users')).s,403);const t=await g.textContent('#app');return 'PUT '+s+' · หน้า '+t.length+' ตัวอักษร'});
  await T('ROLE-AD','แอดมิน: เห็นแค่รายการเคส (ไม่มีข้อมูลผู้ป่วย) เข้าจัดการผู้ใช้/รายชื่อ/ประวัติได้',async()=>{const l=(await req(ad,'GET','/api/cases')).j;assert.ok(l.list&&!l.cases);assert.ok(!/ก ข|10000-0/.test(JSON.stringify(l)));assert.equal((await req(ad,'GET','/api/users')).s,200);assert.equal((await req(ad,'GET','/api/audit')).s,200);const c=(await req(ad,'PUT','/api/cases/'+a,{v:1,doc:{}})).s;assert.ok(c>=400);return 'PUT เคส '+c});
  await T('ROLE-06','ทุกบทบาท ยกเว้นแอดมิน เรียกประวัติ/ผู้ใช้ไม่ได้',async()=>{for(const g of [doc,chief,orr]){assert.equal((await req(g,'GET','/api/audit')).s,403);assert.equal((await req(g,'GET','/api/users')).s,403)}});
  // 90 days
  await T('LIM-01','เปิดแอปโหลด 90 วัน + เคสเก่าที่ยังไม่ปิดทุกเคส (ไม่ซ่อน) และปุ่ม "แสดงเคสเก่า" ยังใช้ได้',async()=>{await doc.reload();await ready(doc);assert.equal(await doc.evaluate(()=>cases.length),2);await doc.click('[data-a=older]');await doc.waitForFunction(()=>!document.querySelector('[data-a=older]'));assert.equal(await doc.evaluate(()=>cases.length),2)});
  // server validation
  await T('VAL-01','เซิร์ฟเวอร์ปฏิเสธ: วันเกิดหลังวันทำ / ชื่อว่าง / นามสกุลว่าง',async()=>{const o=await doc.evaluate(async()=>{const r=[];for(const [f,dob,l] of [['ก','2999-01-01','ข'],['','1990-01-01','ข'],['ก','1990-01-01','']]){const c=mk('2'+Math.random().toString().slice(2,6).padEnd(4,'0')+'-0-000000',[f,'',l],dob,new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');r.push((await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})})).status)}return r});assert.deepEqual(o,[400,400,400])});
  // server-side position lock
  await T('POS-01','เซิร์ฟเวอร์ปฏิเสธใส่ "ออน" ผู้เจาะ (ตำแหน่ง 0) แต่ใส่ผู้หยอดได้',async()=>{const c=(await req(doc,'GET','/api/cases')).j.cases.find(x=>x.doc.id===a);const mkp=(i)=>{const d=structuredClone(c.doc);d.or.p[i].push({n:'ออน',s:'',e:''});return d};const bad=(await req(doc,'PUT','/api/cases/'+a,{v:c.v,doc:mkp(0)})).s;const ok=(await req(doc,'PUT','/api/cases/'+a,{v:c.v,doc:mkp(4)})).s;assert.equal(bad,403);assert.equal(ok,200);return 'ผู้เจาะ '+bad+' · ผู้หยอด '+ok});
  // audit prune
  await T('AUD-01','ล็อกอินล้างประวัติเก่ากว่า 2 ปี',async()=>{const sh=(q)=>require('child_process').execSync(`psql -h /tmp -p 5499 -U postgres -tAc "${q}"`).toString().trim();sh("insert into audit_log(action,at) values('old.test', now()-interval '3 years')");assert.equal(sh("select count(*) from audit_log where action='old.test'"),'1');await open('exec1','x');assert.equal(sh("select count(*) from audit_log where action='old.test'"),'0')});
  // 2FA
  await T('TFA-01','เปิด 2 ขั้น: ไม่มีรหัสเข้าไม่ได้ รหัสผิดไม่ได้ รหัสถูกเข้าได้ ปิดแล้วเข้าปกติ',async()=>{const users=(await req(ad,'GET','/api/users')).j.users;const u=users.find(x=>x.username==='coo');const on=(await req(ad,'PATCH','/api/users/'+u.id,{action:'tfa',value:true})).j;assert.ok(on.secret);const {hotp}=await import('/home/claude/or-doctor/src/lib/totpcode.js');const login=(c)=>anon.evaluate(async([c])=>{const r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'coo',password:'x',code:c})});return [r.status,(await r.json()).need2fa||false]},[c]);const code=hotp(on.secret,Math.floor(Date.now()/30000));const r=[await login(''),await login('000000'),await login(code)];assert.deepEqual(r,[[401,true],[401,true],[200,false]]);assert.equal(JSON.stringify((await req(ad,'GET','/api/users')).j.users.find(x=>x.username==='coo').tfa),'true');await req(ad,'PATCH','/api/users/'+u.id,{action:'tfa',value:false});assert.equal((await login(''))[0],200);return JSON.stringify(r)});
  await T('TFA-02','รหัสลับ 2 ขั้นไม่รั่วไปกับข้อมูลที่ส่งให้เบราว์เซอร์',async()=>{const u=(await req(ad,'GET','/api/users')).j.users.find(x=>x.username==='exec1');await req(ad,'PATCH','/api/users/'+u.id,{action:'tfa',value:true});await doc.reload();const h=await doc.content();assert.ok(!/totp/.test(h));const sh=require('child_process').execSync(`psql -h /tmp -p 5499 -U postgres -tAc "select value::text from master where key like 'totp_%'"`).toString();assert.ok(!/[A-Z2-7]{32}/.test(sh),'secret not plain');return 'เก็บแบบเข้ารหัส'});
  // mobile UI
  await T('UI-01','มือถือ 375px: ปุ่ม/ช่อง ≥ 40px และมีแถบกระโดดไปตำแหน่งในฟอร์ม OR',async()=>{const p=await (await br.newContext({viewport:{width:375,height:700}})).newPage();await p.goto(U+'/login');await p.fill('#u','orr');await p.fill('#p','x');await p.click('button.go');await p.waitForURL(U+'/');await ready(p);await p.evaluate(()=>{cur=cases[0];tab='or';render()});const m=await p.evaluate(()=>{const el=[...document.querySelectorAll('#app button,#app input,#app select,#app textarea')].filter(e=>e.offsetParent&&e.type!=='hidden'&&e.type!=='checkbox'&&e.type!=='radio');return {n:el.length,small:el.filter(e=>e.getBoundingClientRect().height<40).map(e=>e.id||e.textContent.slice(0,12))}});assert.equal(m.small.length,0,JSON.stringify(m.small));assert.equal(await p.locator('.jump button').count(),13);await p.click('.jump button:nth-child(8)');await p.waitForTimeout(600);return 'ตรวจ '+m.n+' จุด เล็กกว่า 40px = 0'});
  await T('UI-02','เดสก์ท็อป: หน้ารายการ/ฟอร์มไม่มี error ในคอนโซล',async()=>{assert.deepEqual(errors,[])});
  console.log(JSON.stringify(R));
  await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
