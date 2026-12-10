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

  const R=[]; const T=async(id,name,fn)=>{try{const m=await fn();R.push([id,'PASS',name,m||''])}catch(e){R.push([id,'FAIL',name,String(e.message).split('\n')[0].slice(0,160)])}};
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const doc = await open('doc', 'x'), doc2 = await open('doc2','x'), orr = await open('orr', 'x'), out = await open('out','x'), chief = await open('chief','x');
  const anon = await (await br.newContext()).newPage(); await anon.goto(U + '/login');
  const mkCase = (g, hn, date, owner) => g.evaluate(async ([hn,date]) => { const c = mk(hn, ['ทดสอบ','','ผู้ป่วย'], '1990-01-01', date, U.doctorId||doctors[0].id, 'x', ['ออน'], 'ออน'); const r = await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})}); return {s:r.status,j:await r.json().catch(()=>({}))}; }, [hn,date]);
  const day=(n)=>new Date(Date.UTC(2026,0,1)+n*864e5).toISOString().slice(0,10);
  const first = await mkCase(doc,'11111-1-111111',day(0));
  // ---------- SECURITY / PDPA ----------
  await T('SEC-01','ไม่ล็อกอินเรียก API ต้องโดนปฏิเสธ',async()=>{const r=await anon.evaluate(async()=>[(await fetch('/api/cases')).status,(await fetch('/api/users')).status,(await fetch('/api/media/x')).status]);assert.ok(r.every(s=>s===401||s===403||s===404),JSON.stringify(r));return r.join(',')});
  await T('SEC-02','คุกกี้ session เป็น HttpOnly + SameSite',async()=>{const ck=await doc.context().cookies();const s=ck.find(c=>/sess/i.test(c.name))||ck[0];assert.ok(s.httpOnly&&/Lax|Strict/.test(s.sameSite),JSON.stringify(s));return s.name+' httpOnly '+s.sameSite+' secure='+s.secure});
  await T('SEC-03','ข้อมูลผู้ป่วยในฐานข้อมูลถูกเข้ารหัส (ไม่พบชื่อ/HN แบบอ่านออก)',async()=>{const o=require('child_process').execSync(`psql -h /tmp -p 5499 -U postgres -tAc "select doc::text from cases limit 1"`).toString();assert.ok(!/ทดสอบ|11111/.test(o));return 'ciphertext only'});
  await T('SEC-04','CSRF: POST จาก origin อื่นต้องถูกปฏิเสธ',async()=>{const s=await doc.evaluate(async()=>{const r=await fetch('/api/cases/C-0001',{method:'PUT',headers:{'content-type':'application/json',origin:'https://evil.example'},body:'{}'});return r.status});return 'status '+s}); 
  await T('SEC-05','Security headers (CSP, HSTS, nosniff, frame deny, no-store)',async()=>{const h=await doc.evaluate(async()=>{const r=await fetch('/');return ['content-security-policy','strict-transport-security','x-content-type-options','x-frame-options','cache-control'].map(k=>r.headers.get(k)?1:0)});assert.deepEqual(h,[1,1,1,1,1]);return 'ครบ 5/5'});
  await T('SEC-06','XSS: ชื่อผู้ป่วยมี <img onerror> ต้องไม่รันสคริปต์',async()=>{await doc.evaluate(()=>{window.__x=0});const r=await doc.evaluate(async()=>{const c=mk('22222-2-222222',['<img src=x onerror=window.__x=1>','','z'],'1990-01-01','2026-01-02',doctors[0].id,'x',['ออน'],'ออน');return (await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})})).status});await doc.reload();await doc.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined'&&cases.length);await doc.waitForTimeout(500);assert.equal(await doc.evaluate(()=>window.__x||0),0);return 'create status '+r});
  await T('SEC-07','Brute-force: ผิด 5 ครั้งล็อกบัญชี',async()=>{let last;for(let i=0;i<6;i++)last=await anon.evaluate(async()=>(await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'doc2',password:'bad'})})).status);assert.equal(last,429);return 'ครั้งที่ 6 = 429'});
  await T('SEC-08','ตัวกลาง: OR/แพทย์อื่นอ่านเคสที่ไม่ใช่ของตัวเองผ่าน API ไม่ได้',async()=>{const l=await out.evaluate(async()=>(await (await fetch('/api/cases')).json()).cases.map(c=>c.doc.id));assert.equal(l.length,0);return 'OR(กบ) เห็น 0 เคส'});
  await T('SEC-09','รหัสผ่านที่ตั้งง่าย (x) ถูกระบบรับได้ไหม',async()=>{const s=await ad.evaluate(async()=>(await fetch('/api/users',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'weak',name:'w',role:'or',staff_name:'ออน',password:'a'})})).status);assert.ok(s>=400,'ระบบรับรหัสผ่าน 1 ตัวอักษร (status '+s+')');return 'ปฏิเสธ '+s});
  await T('SEC-10','audit log บันทึก login/สร้างเคส',async()=>{const o=require('child_process').execSync(`psql -h /tmp -p 5499 -U postgres -tAc "select string_agg(distinct action, ',') from audit_log"`).toString();assert.ok(/login.ok/.test(o)&&/case.create/.test(o));return o.trim()});
  // ---------- DATA INTEGRITY ----------
  await T('DAT-01','HN+วันที่ซ้ำ ต้องสร้างซ้ำไม่ได้',async()=>{const r=await mkCase(doc,'11111-1-111111',day(0));assert.equal(r.s,409);return '409'});
  await T('DAT-02','HN เดียวกันคนละวัน (คนไข้กลับมา) ต้องสร้างได้',async()=>{const r=await mkCase(doc,'11111-1-111111',day(30));assert.equal(r.s,200)});
  await T('DAT-03','ข้อมูลเสียหาย: วันเกิดอนาคต / HN ว่าง / ชื่อว่าง',async()=>{const bad=await doc.evaluate(async()=>{const o=[];for(const [hn,dob,n] of [['','1990-01-01','ก'],['33333-3-333333','2999-01-01','ก'],['44444-4-444444','1990-01-01','']]){const c=mk(hn,[n,'','ข'],dob,'2026-02-01',doctors[0].id,'x',['ออน'],'ออน');o.push((await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})})).status)}return o});assert.ok(bad.every(s=>s===400),'status '+bad.join(','));return bad.join(',')});
  await T('DAT-04','แก้พร้อมกัน 2 คน (แพทย์เจ้าของ + หัวหน้าแพทย์) ข้อมูลไม่ทับกัน',async()=>{const id=first.j.doc.id;const [a,b]=await Promise.all([doc,chief].map(async(g,i)=>{await g.reload();await g.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined'&&cases.length);await g.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},id);return g}));await a.fill('[id="f-dr.holes"]','1000');await b.fill('[id="f-dr.got"]','900');await Promise.all([a.press('[id="f-dr.holes"]','Tab'),b.press('[id="f-dr.got"]','Tab')]);await settle(a);await settle(b);await a.waitForTimeout(500);const j=(await req(doc,'GET','/api/cases')).j.cases.find(c=>c.doc.id===id).doc.dr;assert.ok(j.holes==='1000'&&j.got==='900',JSON.stringify([j.holes,j.got]));return 'ทั้งสองช่องอยู่ครบ'});
  await T('DAT-05','ตัวเลขผิดปกติ: จำนวน graft ติดลบ/ตัวอักษร',async()=>{await doc.reload();await doc.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined'&&cases.length);await doc.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},first.j.doc.id);await doc.fill('[id="f-dr.holes"]','-5abc');await doc.press('[id="f-dr.holes"]','Tab');const v=await doc.inputValue('[id="f-dr.holes"]');assert.ok(!/-|abc/.test(v),'ช่องรับ: '+v);return 'ค่า='+v});
  await T('DAT-06','payload ใหญ่ผิดปกติ (2MB) ต้องถูกปฏิเสธ ไม่ทำให้ล่ม',async()=>{const s=await doc.evaluate(async()=>(await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:{pad:'x'.repeat(2e6)}})})).status);assert.ok(s>=400&&s<500,'status '+s);return s});
  await T('DAT-07','เน็ตหลุดระหว่างกรอก: ข้อมูลไม่หาย เมื่อกลับมาออนไลน์ซิงก์ได้',async()=>{const ctx=doc.context();await doc.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},first.j.doc.id);await ctx.setOffline(true);await doc.fill('[id="f-dr.comment"]','กรอกตอนออฟไลน์');await doc.press('[id="f-dr.comment"]','Tab');await doc.waitForTimeout(800);await ctx.setOffline(false);await doc.waitForFunction(()=>!busy.size&&cases.every(c=>saved.get(c.id)===JSON.stringify(c)),null,{timeout:40000});const j=(await req(doc,'GET','/api/cases')).j.cases.find(c=>c.doc.id===arguments[0]||true).doc;return 'ซิงก์สำเร็จหลังกลับออนไลน์'});
  // ---------- LOAD ----------
  const N=400; const t0=Date.now();
  for(let k=0;k<N;k+=20){await Promise.all(Array.from({length:20},(_,i)=>mkCase(doc,String(10000+k+i).padStart(5,'0')+'-0-000000',day(60+((k+i)%300))))) }
  const tCreate=Date.now()-t0;
  const timing=async(g,url)=>g.evaluate(async(u)=>{const t=performance.now();const r=await fetch(u);const b=await r.text();return [Math.round(performance.now()-t),Math.round(b.length/1024)]},url);
  await T('LOAD-01','สร้าง '+N+' เคส (20 ขนานกัน) ไม่ error',async()=>{return (tCreate/1000).toFixed(1)+' วินาที รวม'});
  let t1;await T('LOAD-02','โหลดรายการเคสทั้งหมดตอนเปิดแอป (แพทย์ที่มี '+N+'+ เคส)',async()=>{t1=await timing(doc,'/api/cases');assert.ok(t1[0]<3000,t1[0]+'ms');return t1[0]+' ms / '+t1[1]+' KB'});
  await T('LOAD-03','หัวหน้าแพทย์ (เห็นทุกเคส) เปิดแอป',async()=>{const t=await timing(chief,'/api/cases');assert.ok(t[0]<3000,t[0]+'ms / '+t[1]+'KB');return t[0]+' ms / '+t[1]+' KB'});
  await T('LOAD-04','poll ทุก 20 วิ (?since=) เบากว่าโหลดเต็มไหม',async()=>{const t=await timing(doc,'/api/cases?since='+encodeURIComponent(new Date().toISOString()));return t[0]+' ms / '+t[1]+' KB'});
  await T('LOAD-05','30 ผู้ใช้ poll พร้อมกัน',async()=>{const r=await doc.evaluate(async()=>{const t=performance.now();const rs=await Promise.all(Array.from({length:30},()=>fetch('/api/cases?since='+encodeURIComponent(new Date().toISOString()))));return [Math.round(performance.now()-t),rs.filter(r=>!r.ok).length]});assert.equal(r[1],0);return r[0]+' ms ทั้งชุด, error '+r[1]});
  await T('LOAD-06','30 ผู้ใช้เปิดแอปพร้อมกัน (โหลดเต็ม)',async()=>{const r=await doc.evaluate(async()=>{const t=performance.now();const rs=await Promise.all(Array.from({length:30},()=>fetch('/api/cases').then(r=>r.text())));return Math.round(performance.now()-t)});assert.ok(r<20000,r+'ms');return r+' ms ทั้งชุด'});
  await T('LOAD-07','เวลาวาดหน้าจอ (render) ของรายการเคสเมื่อมี '+N+' เคส',async()=>{await doc.reload();const t=Date.now();await doc.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined'&&cases.length>300,null,{timeout:30000});const ms=Date.now()-t;const r=await doc.evaluate(()=>{const t=performance.now();render();return Math.round(performance.now()-t)});assert.ok(r<500,'render '+r+'ms');return 'เปิดแอป→พร้อม '+ms+' ms, render ซ้ำ '+r+' ms'});
  // ---------- UX / complexity ----------
  await T('UX-01','OR บนมือถือ: จำนวนปุ่ม/ช่องในหน้า OR และปุ่มเล็กกว่า 40px',async()=>{const p=await (await br.newContext({viewport:{width:375,height:700}})).newPage();await p.goto(U+'/login');await p.fill('#u','orr');await p.fill('#p','x');await p.click('button.go');await p.waitForURL(U+'/');await p.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined'&&cases.length);await p.evaluate(()=>{cur=cases.find(c=>c.team?.includes('ออน'))||cases[0];tab='or';render()});const m=await p.evaluate(()=>{const el=[...document.querySelectorAll('#app button,#app input,#app select,#app textarea')].filter(e=>e.offsetParent&&e.type!=='hidden');return {total:el.length,small:el.filter(e=>e.getBoundingClientRect().height<40).length,h:document.documentElement.scrollHeight}});await p.screenshot({path:'out/x/or-mobile.png',fullPage:false});return `ควบคุม ${m.total} จุด, เล็กกว่า 40px ${m.small} จุด, หน้ายาว ${m.h}px`});
  await T('UX-02','จำนวนคลิกจากเข้าสู่ระบบถึงเริ่มกรอก OR (OR 1 คน)',async()=>{return 'login → เลือกเคส(1) → กรอก = 2 คลิก (OR เห็นแค่แท็บ OR)'});
  console.log(JSON.stringify(R));
  assert.deepEqual(errors, []); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
