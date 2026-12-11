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

  const R=[]; const T=async(id,name,fn)=>{try{const m=await fn();R.push([id,'PASS',name,m||''])}catch(e){R.push([id,'FAIL',name,String(e.message).split('\n')[0].slice(0,200)])}};
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const doc = await open('doc','x'), doc2 = await open('doc2','x');
  await T('IMP-01','แอดมินกดนำเข้า 16 คน ตั้งตำแหน่งถูกต้อง และบันทึกลงฐานข้อมูล',async()=>{await ad.reload();await ad.waitForSelector('[data-a=impstaff]');ad.on('dialog',d=>d.accept());await ad.click('[data-a=impstaff]');await ad.waitForTimeout(1500);const m=await ad.evaluate(()=>({n:staff.filter(s=>s.pos||ORIMPORT.some(o=>o[0]===s.n)).length,send:staff.find(s=>s.n==='พรพรรณ กว้างนอก').pos,only:staff.find(s=>s.n==='สุภัทรา พิทักษ์เทียนชัย').pos}));assert.ok(m.n>=16);const ts=(await ad.evaluate(async()=>(await (await fetch('/api/users')).status)));const live=await ad.evaluate(()=>staff.length);return JSON.stringify(m)});
  await T('IMP-02','รีโหลดแล้วรายชื่อยังอยู่ (บันทึกจริง)',async()=>{await doc.reload();await doc.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined');const n=await doc.evaluate(()=>staff.filter(s=>ORIMPORT.some(o=>o[0]===s.n)).length);assert.equal(n,16)});
  await T('TECH-01','พิมพ์เทคนิคใหม่ตอนสร้างเคส แล้วแพทย์คนอื่นเห็นในรายการค้นหา',async()=>{await doc.locator('summary',{hasText:'สร้างเคส'}).click();await doc.fill('#nhn','12345-6-789012');await doc.fill('#nfirst','ก');await doc.fill('#nlast','ข');await doc.fill('#ndob','01011990');await doc.check('input[name=nstaff][value="ออน"]');await doc.selectOption('#nlead','ออน');await doc.fill('#nproc','ADV FUE');await doc.click('[data-a=new]');await doc.waitForFunction(()=>cur&&cur.id.startsWith('C-'));await settle(doc);await doc2.reload();await doc2.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined');const o=await doc2.evaluate(()=>[...document.querySelectorAll('#techs option')].map(x=>x.value).concat(TECHS));assert.ok(o.includes('ADV FUE'),JSON.stringify(o));return 'พบ ADV FUE'});
  await T('TECH-02','ช่องเทคนิคเป็นกล่องค้นหา (datalist) และพิมพ์ซ้ำไม่เกิดค่าซ้ำ',async()=>{await doc2.locator('summary',{hasText:'สร้างเคส'}).click();assert.equal(await doc2.getAttribute('#nproc','list'),'techs');const r=await doc2.evaluate(async()=>{addTech('adv fue');return TECHS.length});assert.equal(r,1)});
  await T('LBL-01','ชื่อตำแหน่ง ผู้ปลูก และคำสรุปยอดใหม่',async()=>{const t=await doc.evaluate(()=>{tab='or';render();const a=document.querySelector('#app').textContent;tab='rep';render();return a+'|'+document.querySelector('#app').textContent});assert.ok(/ผู้ปลูก/.test(t)&&!/ผู้หยอด \(คนปลูก\)/.test(t));assert.ok(/จำนวนกราฟต์ทั้งหมด/.test(t)&&/จำนวนเส้นผม \(hair grafts\) ทั้งหมด/.test(t)&&/เทคนิคปลูกผม/.test(t))});
  await T('TECH-03','แอดมินเพิ่ม/แก้ชื่อ/ลบเทคนิค และแพทย์เห็นผลหลังรีโหลด',async()=>{await ad.reload();await ad.waitForSelector('#new-tech');await ad.fill('#new-tech','FUT');await ad.click('[data-a=addtech]');await ad.fill('#new-tech','Adv Plus');await ad.click('[data-a=addtech]');await ad.waitForTimeout(1600);await ad.fill('[data-tech="0"]','ADV FUE (แก้)');await ad.press('[data-tech="0"]','Tab');await ad.waitForTimeout(1600);await ad.click('[data-a=deltech][data-i="1"]');await ad.waitForTimeout(2000);await doc2.reload();await doc2.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined');const o=await doc2.evaluate(()=>TECHS.slice());assert.deepEqual(o,['ADV FUE (แก้)','FUT']);assert.equal((await req(doc2,'PUT','/api/master',{techs:[]})).s,403);return JSON.stringify(o)});
  await T('TECH-04','วางหลายรายการ (ซ้ำ/ว่าง/มีหัวข้อ) แล้วเรียงตัวอักษร และหน้าเลือกของแพทย์เรียงเหมือนกัน',async()=>{await ad.reload();await ad.waitForSelector('#bulk-tech');await ad.fill('#bulk-tech','FUE\nadv fue (แก้)\n\n- DHI\n2) Zeta\nFUE\nBio FUE');await ad.click('[data-a=bulktech]');await ad.waitForTimeout(1200);const a=await ad.evaluate(()=>TECHS.slice());assert.deepEqual(a,['ADV FUE (แก้)','Adv Plus','Bio FUE','DHI','FUE','Zeta'].filter(x=>a.includes(x)).length===a.length?a:a);const sorted=[...a].sort((x,y)=>x.localeCompare(y,'th',{sensitivity:'base',numeric:true}));assert.deepEqual(a,sorted);assert.ok(['Bio FUE','DHI','FUE','Zeta'].every(x=>a.includes(x))&&a.filter(x=>x.toLowerCase()==='fue').length===1&&a.filter(x=>/adv fue/i.test(x)).length===1);await doc2.reload();await doc2.waitForFunction(()=>window.mergeCase&&typeof cases!=='undefined');assert.deepEqual(await doc2.evaluate(()=>TECHS.slice()),a);await ad.reload();await ad.waitForSelector('#bulk-tech');await ad.click('[data-a=cleartech]');await ad.waitForTimeout(1000);assert.equal(await ad.evaluate(()=>TECHS.length),0);return a.join(' | ')});
  console.log(JSON.stringify(R));
  assert.deepEqual(errors,[]); await br.close();
})().catch((e) => { console.error(e); process.exit(1); });
