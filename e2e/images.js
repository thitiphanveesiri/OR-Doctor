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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,240)])}};
  const fs=require('fs'),cr=require('crypto'),sha=b=>cr.createHash('sha256').update(b).digest('hex');
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true}]});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000006',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await d.reload();await d.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await d.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},id);
  const up=async(f)=>{const n=await d.evaluate(()=>cur.dr.img.length);await d.setInputFiles('#m-img-after',f);await d.waitForFunction(n=>cur.dr.img.length>n,n,{timeout:60000});return d.evaluate(()=>cur.dr.img.at(-1).url)};
  const same=async(file,url)=>{const h=await d.evaluate(async u=>{const b=new Uint8Array(await (await fetch(u)).arrayBuffer());const x=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(x)].map(v=>v.toString(16).padStart(2,'0')).join('')},url);assert.equal(h,sha(fs.readFileSync(file)),'ไบต์ไม่ตรงต้นฉบับ')};
  for(const [n,f] of [['PNG เล็ก (ส่งครั้งเดียว) ไบต์ตรงต้นฉบับ','/tmp/small.png'],['PNG ใหญ่ >4MB (ส่งเป็นชิ้น) ไบต์ตรงต้นฉบับ','/tmp/big.png'],['GIF ไบต์ตรงต้นฉบับ','/tmp/a.gif'],['HEIC (ไม่มี type) รับได้ ไบต์ตรงต้นฉบับ','/tmp/fake.heic']])
    await T(n,async()=>{const u=await up(f);await same(f,u);return fs.statSync(f).size+' bytes'});
  await T('ไฟล์ที่ไม่ใช่ภาพ (.txt) ถูกปฏิเสธ',async()=>{fs.writeFileSync('/tmp/x.txt','hello');await d.setInputFiles('#m-img-after','/tmp/x.txt');await d.waitForTimeout(500);assert.ok(/รองรับเฉพาะภาพ/.test(await d.textContent('#msg').catch(()=>'')||await d.textContent('body')))});
  await T('ภาพ .heic ที่เบราว์เซอร์แสดงไม่ได้ มีลิงก์ดาวน์โหลดแทน',async()=>{await d.evaluate(()=>{render();document.querySelector('#app img[data-h]')?.scrollIntoView()});await d.waitForSelector('#app a[download]',{timeout:20000})});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
