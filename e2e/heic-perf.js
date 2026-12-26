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

  const R=[];
  await req(ad,'PUT','/api/master',{doctors:[{id:'d1',n:'หมอเอ',on:true}],staff:[{n:'ออน',on:true}],sales:[{n:'ฮิม',on:true}],impl:[{n:'I10',on:true}],punch:[{n:'1.0',on:true}],types:[['1-Hair',1],['2-Hair',2],['3-Hair',3],['4-Hair',4],['Partial',0],['อื่นๆ',0]].map(([n,h],id)=>({id,n,h:h||undefined,on:true}))});
  const d=await open('doc','x');await d.waitForFunction(()=>typeof cases!=='undefined');
  const id=await d.evaluate(async()=>{const c=mk('10000-0-000010',['ก','','ข'],'1990-01-01',new Date().toISOString().slice(0,10),doctors[0].id,'x',['ออน'],'ออน');const x=await fetch('/api/cases',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({doc:c})});return (await x.json()).doc.id});
  await d.reload();await d.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  await d.evaluate(id=>{cur=cases.find(c=>c.id===id);tab='dr';render()},id);
  await d.setInputFiles('#m-img-after',[0,1,2,3,4,5,6,7].map(i=>'/tmp/p'+i+'.heic'));
  await d.waitForFunction(()=>cur.dr.img.length===8,null,{timeout:240000});
  await d.waitForTimeout(1500);
  // fresh load = what a user sees when opening the case
  const ctx=d.context();const p=await ctx.newPage();
  await p.addInitScript(()=>{window.__lt=[];try{new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push(e.duration))).observe({type:'longtask',buffered:true})}catch{}});
  await p.goto(U+'/');await p.waitForFunction(()=>typeof cases!=='undefined'&&cases.length>0);
  const res=await p.evaluate(async(id)=>{
    const gaps=[];let last=performance.now(),run=true;const loop=()=>{const n=performance.now();gaps.push(n-last);last=n;if(run)requestAnimationFrame(loop)};requestAnimationFrame(loop);
    cur=cases.find(c=>c.id===id);tab='dr';const t0=performance.now();render();
    const ready=()=>[...document.querySelectorAll('#app img.pv')].filter(i=>i.src.startsWith('blob:')&&i.naturalWidth>0).length;
    let first=0,all=0,scrolled=0,dir=1;
    while(performance.now()-t0<120000){
      await new Promise(r=>requestAnimationFrame(r));
      const maxY=document.documentElement.scrollHeight-innerHeight;
      scrollBy(0,18*dir);if(scrollY>=maxY-2)dir=-1;if(scrollY<=0&&dir<0)dir=1;
      const n=ready();if(n&&!first)first=performance.now()-t0;if(n>=8){all=performance.now()-t0;break}
    }
    run=false;await new Promise(r=>setTimeout(r,100));
    const g=gaps.slice(2);return {firstMs:Math.round(first),allMs:Math.round(all),ready:ready(),frames:g.length,gapMax:Math.round(Math.max(...g)),gaps100:g.filter(x=>x>100).length,gaps50:g.filter(x=>x>50).length,longTasks:window.__lt.length,longTaskTotal:Math.round(window.__lt.reduce((a,b)=>a+b,0)),longTaskMax:Math.round(Math.max(0,...window.__lt)),scrollY:Math.round(scrollY),mem:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null};
  },id);
  console.log('PERF '+JSON.stringify(res));
  await br.close();
})().catch(e=>{console.error(e);process.exit(1)});
