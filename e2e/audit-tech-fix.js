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

  const R=[];const T=async(n,f)=>{try{R.push(['PASS',n,await f()||''])}catch(e){R.push(['FAIL',n,String(e.message).slice(0,200)])}};
  await req(ad,'PUT','/api/master',{techs:['FUE','DHI']});
  await ad.reload();
  await T('audit ไม่มี [object Promise]',async()=>{await ad.evaluate(()=>{tab='admin';render()}).catch(()=>{});await ad.click('[data-a=atab][data-t=audit]');const b=ad.locator('[data-a=audload]');if(!await b.count()){for(const x of ['adm','admin','users']){await ad.evaluate(x=>{try{tab=x;render()}catch(e){}},x);if(await b.count())break}}await b.first().click();await ad.waitForTimeout(800);const t=await ad.textContent('body');assert.ok(!/object Promise/.test(t));assert.ok(/เข้าสู่ระบบ|ออกจากระบบ|ตั้งรหัส/.test(t),'ไม่มีแถวประวัติ')});
  const doc=await open('doc','x');
  await T('ช่องเทคนิค: โฟกัสแล้วว่าง, blur เฉยๆ คืนค่า, พิมพ์แล้วลบได้',async()=>{await doc.waitForFunction(()=>typeof cases!=='undefined');const r=await doc.evaluate(()=>{app.insertAdjacentHTML('beforeend','<input id="tt" list="techs" value="FUE">');const t=document.getElementById('tt'),o=[];t.focus();o.push(t.value);t.blur();o.push(t.value);t.focus();t.value='D';t.dispatchEvent(new Event('input',{bubbles:true}));t.value='';t.dispatchEvent(new Event('input',{bubbles:true}));t.blur();o.push(t.value);t.remove();return o});assert.deepEqual(r,['','FUE','']);return r.join('|')});
  console.log(JSON.stringify(R));await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
