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
  const fs=require('fs');
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true}],sales:[{n:'ฮิม',on:true}],impl:[{n:'I10',on:true}],punch:[{n:'1.0',on:true}],types:[['1-Hair',1],['2-Hair',2],['3-Hair',3],['4-Hair',4],['Partial',0],['อื่นๆ',0]].map(([n,h],id)=>({id,n,h:h||undefined,on:true}))});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const errs=[];d.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))});d.on('pageerror',e=>errs.push(String(e).slice(0,160)));
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000009',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await d.reload();await d.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await d.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},id);
  await T('อัปโหลด HEIC จริง (2 MB) สำเร็จ',async()=>{await d.setInputFiles('#m-img-after','/tmp/real.heic');await d.waitForFunction(()=>cur.dr.img.length>0,null,{timeout:60000})});
  await T('พรีวิว HEIC (ย่อ 1280px) แสดงเป็นภาพจริง (แปลงฝั่งเบราว์เซอร์) ไม่ใช่ลิงก์ดาวน์โหลด',async()=>{await d.waitForFunction(()=>{const i=document.querySelector('#app img.pv');return i&&i.src.startsWith('blob:')&&i.naturalWidth>0},null,{timeout:20000}).catch(async e=>{const dbg=await d.evaluate(async()=>{const i=document.querySelector('#app img.pv, #app a[download]');let m='';try{await heicUrl(cur.dr.img[0].url)}catch(e){m=String(e&&e.message||e)}return [i&&i.outerHTML.slice(0,160),m,typeof libheif]});throw new Error('errs: '+errs.join(' || ')+' dbg: '+JSON.stringify(dbg))});const w=await d.evaluate(()=>[document.querySelector('#app img.pv').naturalWidth,document.querySelector('#app img.pv').naturalHeight]);assert.deepEqual(w,[1280,960],'พรีวิวย่อเหลือด้านยาว 1280 '+w);return w.join('x')+' errs='+errs.join(' | ')});
  await T('ไฟล์ต้นฉบับบนเซิร์ฟเวอร์ยังเป็น HEIC ไบต์ตรงเดิม',async()=>{const h=await d.evaluate(async()=>{const u=cur.dr.img[0].url;const b=new Uint8Array(await (await fetch(u)).arrayBuffer());const x=await crypto.subtle.digest('SHA-256',b);return [[...new Uint8Array(x)].map(v=>v.toString(16).padStart(2,'0')).join(''),(await fetch(u)).headers.get('content-type')]});assert.equal(h[0],require('crypto').createHash('sha256').update(fs.readFileSync('/tmp/real.heic')).digest('hex'));return h[1]});
  await T('ขยายดูภาพ (zoom) ได้ความละเอียดเต็ม 1600x1200',async()=>{await d.evaluate(()=>acts.zoom({dataset:{i:0}}));await d.waitForFunction(()=>big.src.startsWith('blob:')&&big.naturalWidth===1600,null,{timeout:30000})});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
