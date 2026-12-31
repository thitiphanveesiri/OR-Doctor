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
  const XS=()=>'x';const R=[];const T=async(id,n,f)=>{try{R.push([id,'PASS',n,await f()||''])}catch(e){R.push([id,'FAIL',n,String(e.message).slice(0,300)])}};
  assert.equal((await req(ad, 'PUT', '/api/master', { doctors: [{ id: 'd1', n: 'หมอเอ', on: true }, { id: 'd2', n: 'หมอกี้', on: true }, { id: 'd3', n: 'หมอซี', on: true, chief: true }], staff: L('ออน', 'เอก', XS('S')), sales: L('ฮิม', XS('P')), impl: L('I10'), punch: L('1.0'), types: ['One Hair','Two Hair','3–4 Hair','Partial','Transaction'].map((n, id) => ({ id, n, on: true })) })).s, 200);
  for (const b of [{ username: 'doc', name: 'หมอเอ', role: 'doctor', doctor_id: 'd1', password: 'x' },{ username: 'doc2', name: 'หมอกี้', role: 'doctor', doctor_id: 'd2', password: 'x' },{ username: 'chief', name: 'หมอซี', role: 'doctor', doctor_id: 'd3', password: 'x' },{ username: 'orr', name: 'ออน', role: 'or', staff_name: 'ออน', password: 'x' },{ username: 'out', name: 'เอก', role: 'or', staff_name: 'เอก', password: 'x' },{ username: 'ceo1', name: XS('U'), role: 'ceo', password: 'x' },{ username: 'ex1', name: 'ex', role: 'ex', password: 'x' },{ username: 'twofa', name: 'ทูเอฟเอ', role: 'ceo', password: 'x' }]) assert.equal((await req(ad, 'POST', '/api/users', b)).s, 200);
  const settle = (g) => g.waitForFunction(() => !busy.size && cases.every((c) => saved.get(c.id) === JSON.stringify(c)));
  const d=await open('doc','x');
  const mkc=async(hn)=>{await d.locator('summary',{hasText:'สร้างเคส'}).click();await d.fill('#nhn',hn);await d.fill('#nfirst','สมชาย');await d.fill('#nlast','ทดสอบ');await d.fill('#ndob','01011990');await d.check('input[name=nstaff][value="ออน"]');await d.selectOption('#nlead','ออน');await d.click('[data-a=new]');await d.waitForFunction(()=>cur&&cur.id.startsWith('C-'));await settle(d);const id=await d.evaluate(()=>cur.id);return id};
  const id=await mkc('33333-3-333333');
  const TYPES=await d.evaluate(()=>types.filter(t=>t.h&&t.on).map(t=>[t.id,t.h]));
  const id3=TYPES.find(t=>t[1]===3)?.[0],id1=TYPES.find(t=>t[1]===1)?.[0],id2=TYPES.find(t=>t[1]===2)?.[0];
  const calc=(n)=>d.evaluate(([n,a,b,c])=>{trimmers(cur).length||(cur.or.p[TRIM]=[{n:'A'},{n:'B'}]);cur.or.g={};cur.or.g[a]=[16,40];adjDraft={id:cur.id,lines:[{t:0,src:a,n:String(n),p:0}],man:{},why:''};const k=lineCalc(cur);return {err:k.err,d:k.d,res:k.res[0]}},[n,id3,id2,id1]);
  await T('SP-01','แยกเกินที่ตัวเองมี (50 > 16) แต่ไม่เกินกองรวม (56): ไม่ล็อก ไม่ error',async()=>{const k=await calc(50);assert.equal(k.err,'');assert.equal(k.d[id3][0],-50);assert.ok(/กองรวม/.test(k.res)&&!/เกินกองรวม/.test(k.res))});
  await T('SP-02','แยกเกินกองรวมทั้งหมด: เตือน',async()=>{const k=await calc(70);assert.equal(k.err,'');assert.ok(/เกินกองรวม/.test(k.res))});
  await T('SP-03','จำนวนไม่ใช่ตัวเลขยังโดนปฏิเสธ',async()=>{const k=await calc('abc');assert.ok(k.err)});
  const save=(n)=>d.evaluate(([n,a])=>{cur.or.g={};cur.or.g[a]=[16,40];cur.or.sent='x';adjDraft={id:cur.id,lines:[{t:0,src:a,n:String(n),p:0}],man:{},why:''};return acts.adjsave()||'saved'},[n,id3]);
  await T('SP-04','บันทึกได้เมื่อรวมไม่ติดลบ แม้ช่องรายคนติดลบ (-34)',async()=>{assert.equal(await save(50),'saved')});
  await T('SP-05','บันทึกไม่ได้เมื่อเกินจำนวนรวมทุกคน (70 > 56)',async()=>{const r=await save(70);assert.ok(/จำนวนรวม/.test(r),String(r))});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
