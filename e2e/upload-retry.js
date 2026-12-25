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
  const run=(retry,seq)=>d.evaluate(async([retry,seq])=>{const real=window.fetch;let n=0;window.fetch=async()=>{const s=seq[n++];if(s==='x')throw new Error('net');return new Response('{}',{status:s})};const t=window.setTimeout;window.setTimeout=(f)=>t(f,0);try{const r=await pieceFetch('/x',{},retry);return{st:r.status,n}}catch(e){return{err:1,n}}finally{window.fetch=real;window.setTimeout=t}},[retry,seq]);
  await T('UP-01','ชิ้นกลางหลุด 2 ครั้งแล้วส่งผ่าน',async()=>{const r=await run(true,['x',502,200]);assert.deepEqual(r,{st:200,n:3})});
  await T('UP-02','ชิ้นสุดท้ายไม่ส่งซ้ำ',async()=>{const r=await run(false,['x']);assert.deepEqual(r,{err:1,n:1})});
  await T('UP-03','4xx (เช่น 413) ไม่ส่งซ้ำ',async()=>{const r=await run(true,[413]);assert.deepEqual(r,{st:413,n:1})});
  await T('UP-04','หลุดต่อเนื่องเกิน 4 ครั้งแล้วยอมแพ้',async()=>{const r=await run(true,['x','x','x','x','x','x']);assert.deepEqual(r,{err:1,n:5})});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
