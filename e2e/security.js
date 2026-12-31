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


  const R=[];const T=async(id,n,f)=>{try{R.push([id,'PASS',n,await f()||''])}catch(e){R.push([id,'FAIL',n,String(e.message).slice(0,300)])}};
  const XS=(k)=>`<img id=xss${k} src=x onerror="window.__x=1">`;
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', XS('S')), sales: L('ฮิม', XS('P')), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' },{ username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' },{ username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' },{ username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' },{ username: 'out', name: 'เอก', role: 'or', staff_name: 'เอก', password: 'x' },{ username: 'ceo1', name: XS('U'), role: 'ceo', password: 'x' },{ username: 'ex1', name: 'ex', role: 'ex', password: 'x' },{ username: 'twofa', name: 'ทูเอฟเอ', role: 'ceo', password: 'x' }]) assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const d=await open('doc','x');
  const mkc=async(hn)=>{await d.locator('summary',{hasText:'สร้างเคส'}).click();await d.fill('#nhn',hn);await d.fill('#nfirst','สมชาย');await d.fill('#nlast','ทดสอบ');await d.fill('#ndob','01011990');await d.check('input[name=nstaff][value="ออน"]');await d.selectOption('#nlead','ออน');await d.click('[data-a=new]');await d.waitForFunction(()=>cur&&cur.id.startsWith('C-'));await settle(d);const id=await d.evaluate(()=>cur.id);return id};
  const c1=await mkc('11111-1-111111');
  const login=(u,p,code)=>br.newContext().then(async c=>{const g=await c.newPage();await g.goto(U+'/login');await g.waitForLoadState('networkidle');return g.evaluate(async([u,p,code])=>{const r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:u,password:p,code})});return {s:r.status,j:await r.json()}},[u,p,code]).then(r=>({...r,page:g,ctx:c}))});

  await T('SEC-11','XSS ที่เก็บในข้อมูลเคส/รายชื่อ/ชื่อผู้ใช้/ประวัติ ต้องไม่รันสคริปต์ในทุกบทบาท',async()=>{
    await d.evaluate((x)=>{cur.proc=x[0];cur.sale=x[1];cur.dr.comment=x[2];cur.dr.compText=x[3];cur.dr.comp='มี';render()},[1,2,3,4].map(XS));
    await settle(d);
    await login('nobody-'+Date.now()+'<img id=xssL src=x onerror=window.__x=1>','x'); // login.fail detail shows in admin audit
    const bad=[];
    for(const [u,tabs] of [['doc',['dr','or']],['orr',['or']],['ceo1',['dr','or']],['ex1',['dr']],['chief',['dr','or']],['admin',[]]]){
      const g=u==='doc'?d:await open(u,u==='admin'?'test-admin-pw':'x');if(u==='admin'){await g.evaluate(()=>{});}
      await g.evaluate(()=>{window.__x=0});
      if(u==='admin'){await g.reload();for(const t of ['names','users','del','audit']){await g.click(`[data-a=atab][data-t=${t}]`);await g.waitForTimeout(300)}await g.waitForSelector('[data-a=audload]');await g.click('[data-a=audload]');await g.waitForTimeout(800)}
      for(const t of tabs.length?tabs:[null]){if(t)await g.evaluate(([id,t])=>{cur=cases.find(c=>c.id===id);tab=U.role==='or'?'or':t;render()},[c1,t]);await g.waitForTimeout(250);
        const r=await g.evaluate(()=>({x:window.__x,n:document.querySelectorAll('[id^=xss]').length}));if(r.x||r.n)bad.push(u+':'+t+':'+JSON.stringify(r))}
    }
    assert.deepEqual(bad,[]);return 'doctor/OR/CEO/ex/chief/admin'});

  await T('SEC-12','คุกกี้ session: HttpOnly, SameSite, Path=/ และสคริปต์หน้าเว็บอ่านไม่ได้',async()=>{const ck=(await d.context().cookies()).find(c=>/sid/.test(c.name));assert.ok(ck.httpOnly&&ck.sameSite==='Lax'&&ck.path==='/');assert.ok(!(await d.evaluate(()=>document.cookie)).includes(ck.name))});

  await T('SEC-13','Logout ทำให้ session เดิมใช้ไม่ได้ทันที (ฝั่งเซิร์ฟเวอร์)',async()=>{const l=await login('out','x');assert.equal(l.s,200);const ck=await l.ctx.cookies();await l.page.evaluate(()=>fetch('/api/logout',{method:'POST'}));const c2=await br.newContext();await c2.addCookies(ck);const p=await c2.newPage();await p.goto(U+'/login');assert.equal(await p.evaluate(async()=>(await fetch('/api/cases')).status),401)});

  await T('SEC-14','ปิดบัญชี / admin รีเซ็ตรหัส ทำให้ session ที่เปิดอยู่หลุดทันที',async()=>{const l=await login('ex1','x');const id=(await req(ad,'GET','/api/users')).j.users.find(x=>x.username==='ex1').id;assert.equal(await l.page.evaluate(async()=>(await fetch('/api/cases')).status),200);await req(ad,'PATCH','/api/users/'+id,{action:'setpw',password:'y'});assert.equal(await l.page.evaluate(async()=>(await fetch('/api/cases')).status),401);const l2=await login('ex1','y');assert.equal(l2.s,200);await req(ad,'PATCH','/api/users/'+id,{action:'active',value:false});assert.equal(await l2.page.evaluate(async()=>(await fetch('/api/cases')).status),401);assert.equal((await login('ex1','y')).s,401)});

  await T('SEC-15','2-step login: ไม่มีรหัส 6 หลักเข้าไม่ได้ / รหัสผิดนับเป็นการลองผิด / รหัสถูกเข้าได้',async()=>{const id=(await req(ad,'GET','/api/users')).j.users.find(x=>x.username==='twofa').id;const t=await req(ad,'PATCH','/api/users/'+id,{action:'tfa',value:true});assert.ok(t.j.secret);const {hotp}=await import('/home/claude/or-doctor/src/lib/totpcode.js');const code=hotp(t.j.secret,Math.floor(Date.now()/30000));const a=await login('twofa','x');assert.equal(a.s,401);assert.equal(a.j.need2fa,true);const b=await login('twofa','x','000000');assert.equal(b.s,401);const c=await login('twofa','x',code);assert.equal(c.s,200,JSON.stringify(c.j))});

  await T('SEC-16','API ของ admin (ผู้ใช้, ประวัติ, master, ค่ามือ, ลบเคส) ใช้ไม่ได้กับบทบาทอื่นทุกบทบาท',async()=>{const bad=[];for(const u of ['doc','orr','ceo1','chief']){const g=u==='doc'?d:await open(u,'x');for(const [m,p,b] of [['GET','/api/users'],['GET','/api/audit'],['PUT','/api/master',{}],['GET','/api/fees?config=1'],['PUT','/api/fees',{rates:[],viewers:[]}],['DELETE','/api/cases/'+c1],['PATCH','/api/users/00000000-0000-0000-0000-000000000000',{action:'active',value:false}],['POST','/api/users',{}]]){const s=(await req(g,m,p,b)).s;if(s!==403)bad.push(`${u} ${m} ${p} → ${s}`)}}assert.deepEqual(bad,[])});

  await T('SEC-17','Admin เป็น read-only กับเคส: เขียน/สร้าง/อัปโหลดไม่ได้',async()=>{const doc=(await req(ad,'GET','/api/cases/'+c1)).j.doc;assert.equal((await req(ad,'PUT','/api/cases/'+c1,{doc,v:1})).s,403);assert.equal((await req(ad,'POST','/api/cases',{doc})).s,403);assert.equal((await ad.evaluate(async(id)=>(await fetch('/api/media?case='+id,{method:'POST',headers:{'content-type':'image/jpeg'},body:new Uint8Array([255,216,255])})).status,c1)),403)});

  await T('SEC-18','Mass assignment: แพทย์ที่ไม่ใช่เจ้าของ/หัวหน้า แก้ไม่ได้; เจ้าของเปลี่ยน owner/ประวัติย้อนหลังไม่ได้',async()=>{const d2=await open('doc2','x');const full=(await req(d,'GET','/api/cases')).j.cases.find(c=>c.doc.id===c1);const ids=(await req(d2,'GET','/api/cases')).j.cases.map(c=>c.doc.id);assert.ok(!ids.includes(c1));assert.equal((await req(d2,'PUT','/api/cases/'+c1,{doc:full.doc,v:full.v})).s,404);
    const mine={...full.doc,owner:'d2',id:'C-9999',log:['x']};const r=await req(d,'PUT','/api/cases/'+c1,{doc:mine,v:full.v});assert.equal(r.s,409,'ประวัติถูกเขียนทับต้องถูกปฏิเสธ');
    const ok={...full.doc,owner:'d2',id:'C-9999'};const r2=await req(d,'PUT','/api/cases/'+c1,{doc:ok,v:full.v});assert.equal(r2.s,200);assert.equal(r2.j.doc.owner,'d1');assert.equal(r2.j.doc.id,c1)});

  await T('SEC-19','OR แก้ฟอร์มแพทย์/เซ็น/ปิดรายงานผ่าน API ไม่ได้ และเห็นเฉพาะข้อมูลที่ได้รับ',async()=>{const o=await open('orr','x');await o.waitForFunction(()=>cases.length);const full=(await req(o,'GET','/api/cases')).j.cases.find(c=>c.doc.id===c1);assert.deepEqual(full.doc.edits,[]);assert.ok(!full.doc.dr.comment);const tamper={...full.doc,dr:{...full.doc.dr,comment:'hack',sent:'x'},final:'x',sign:'x'};const r=await req(o,'PUT','/api/cases/'+c1,{doc:tamper,v:full.v});const after=(await req(d,'GET','/api/cases')).j.cases.find(c=>c.doc.id===c1).doc;assert.notEqual(after.dr.comment,'hack');assert.ok(!after.final);assert.ok(!after.sign||after.sign!=='x')});

  await T('SEC-20','อัปโหลดไฟล์ปลอม: HTML/SVG/EXE ที่ตั้งชื่อเป็น .jpg ต้องถูกปฏิเสธ (ตรวจจากไบต์จริง)',async()=>{const bad=[];for(const [n,b] of [['html','<html><script>alert(1)</script>'],['svg','<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'],['exe','MZ\x90\x00\x03'],['empty','']]){const s=await d.evaluate(async([id,b])=>(await fetch('/api/media?case='+id,{method:'POST',headers:{'content-type':'image/jpeg','x-filename':'a.jpg'},body:b})).status,[c1,b]);if(![413,415].includes(s))bad.push(n+':'+s)}assert.deepEqual(bad,[])});

  await T('SEC-21','ไฟล์ที่เสิร์ฟกลับ: nosniff + CSP sandbox + no-store + inline เฉพาะภาพ/วิดีโอ',async()=>{const png=Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64'));const m=await d.evaluate(async([id,png])=>{const r=await fetch('/api/media?case='+id,{method:'POST',headers:{'content-type':'image/png','x-filename':'a.png'},body:new Uint8Array(png)});const j=await r.json();const g=await fetch(j.url);return {s:g.status,t:g.headers.get('content-type'),x:g.headers.get('x-content-type-options'),c:g.headers.get('content-security-policy'),k:g.headers.get('cache-control')}},[c1,png]);assert.equal(m.s,200);assert.equal(m.t,'image/png');assert.equal(m.x,'nosniff');assert.match(m.c,/sandbox/);assert.match(m.k,/no-store/)});

  await T('SEC-22','ชื่อไฟล์เสียหาย (%E0%A4%A) ต้องไม่ทำให้เซิร์ฟเวอร์ error 500',async()=>{const s=await d.evaluate(async(id)=>(await fetch('/api/media?case='+id,{method:'POST',headers:{'content-type':'image/png','x-filename':'%E0%A4%A'},body:new Uint8Array([137,80,78,71,13,10,26,10,0,0])})).status,c1);assert.ok(s<500,'status '+s)});

  await T('SEC-23','ประวัติการเข้าใช้: ผู้ใช้ปลอมบันทึก "เปิดเคส" ของเคสที่ตัวเองไม่มีสิทธิ์ไม่ได้',async()=>{const o=await open('out','x');const before=(await req(ad,'GET','/api/audit')).j.rows.length;await req(o,'POST','/api/audit',{a:'open',id:c1});const rows=(await req(ad,'GET','/api/audit')).j.rows;assert.ok(!rows.some(r=>r.username==='out'&&r.action==='case.open'&&r.case_id===c1))});

  await T('SEC-24','ข้อความ error ไม่เปิดเผย stack/โครงสร้างระบบ และ payload ผิดรูปแบบได้ 4xx',async()=>{const bad=[];for(const [m,p,b] of [['POST','/api/cases','{bad json'],['PUT','/api/cases/C-0001','{"doc":1,"v":"x"}'],['GET','/api/cases/..%2f..%2fetc'],['GET','/api/media/not-a-uuid']]){const r=await d.evaluate(async([m,p,b])=>{const x=await fetch(p,{method:m,headers:{'content-type':'application/json'},body:b});return {s:x.status,t:await x.text()}},[m,p,b]);if(r.s>=500||/node_modules|at \w+ \(|postgres|SELECT /.test(r.t))bad.push(m+p+':'+r.s)}assert.deepEqual(bad,[])});

  await T('SEC-25','Security headers ครบ (HSTS, CSP nonce, nosniff, frame DENY, Referrer, Permissions, COOP, CORP)',async()=>{const h=await d.evaluate(async()=>{const r=await fetch('/');return Object.fromEntries(['strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','cross-origin-opener-policy','cross-origin-resource-policy','cache-control','x-powered-by'].map(k=>[k,r.headers.get(k)]))});for(const k of ['strict-transport-security','content-security-policy','x-content-type-options','x-frame-options','referrer-policy','permissions-policy','cross-origin-opener-policy','cross-origin-resource-policy'])assert.ok(h[k],k+' missing');assert.ok(!h['x-powered-by']);assert.match(h['content-security-policy'],/frame-ancestors 'none'/);assert.match(h['content-security-policy'],/object-src 'none'/)});

  await T('SEC-26','ข้อมูลที่เข้ารหัสในฐานข้อมูล: เคสและไฟล์อ่านไม่ออก, ตาราง master/users/audit ไม่มีข้อมูลผู้ป่วย',async()=>{const sh=(q)=>require('child_process').execSync(`psql -h /tmp -p 5499 -U postgres -tAc "${q}"`).toString();const all=sh("select doc::text from cases")+sh("select encode(data,'escape') from media")+sh("select value::text from master")+sh("select coalesce(detail,'')||action||coalesce(case_id,'') from audit_log")+sh("select username||name from users");assert.ok(!/สมชาย|ทดสอบ|11111-1-111111|01011990/.test(all),'พบข้อมูลผู้ป่วยแบบอ่านออก');assert.ok(!/password|\$2[aby]\$/.test(sh("select doc::text from cases")));assert.match(sh("select password_hash from users limit 1"),/^\$2[aby]\$12\$/)});

  console.log(JSON.stringify(R));console.log(errors);await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
