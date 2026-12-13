import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const tokens={nico:JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token,selina:JSON.parse(fs.readFileSync('/tmp/runde-i-selina.json','utf8')).token,lukas:JSON.parse(fs.readFileSync('/tmp/runde-i-lukas.json','utf8')).token}; const ids={nico:'p:nico',selina:'p:selina',lukas:'p:lukas'};
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const pages={};
for(const name of Object.keys(tokens)){const c=await b.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:'hausboard_session',value:tokens[name],domain:'127.0.0.1',path:'/'}]);const p=await c.newPage();await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});pages[name]=p;}
const tc=await b.newContext({viewport:{width:1280,height:720}}); const tv=await tc.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'});
const state=async()=>await (await fetch(`http://127.0.0.1:3006/api/spiele/${code}/state`)).json(); const nameOf=id=>Object.entries(ids).find(([,v])=>v===id)?.[0]??'nico';
let last='';
for(let i=0;i<300;i++){
 const s=await state(); const f=s.familieparty; const cur=nameOf(f.turnId); const p=pages[cur]; const m=f.minigame;
 const tag=`${s.phase} r${s.round} ${cur} ${m?.status??'-'}`; if(tag!==last){console.log(i,tag,Object.values(f.coins),Object.values(f.keys).map(k=>k.haus+k.golden+k.rostig));last=tag;}
 if(s.phase==='ergebnis'){console.log('DONE');break;}
 if(s.phase==='finale'){
  const pn=pages[nameOf(f.finale?.currentId)]??p; const btn=pn.locator('.fp-pad__task button:visible, .fp-pad__bigtap:visible').first();
  if(await btn.count()) await btn.click({force:true,timeout:800}).catch(()=>{});
  await new Promise(r=>setTimeout(r,500)); continue;
 }
 if(m){
  if(m.status==='angebot'){const k=tv.getByRole('button',{name:'Kenne ich',exact:true});if(await k.count())await k.click({timeout:1000}).catch(()=>{});else await tv.waitForTimeout(200);}
  else if(m.status==='auswahl'){const c=pages[nameOf(m.chooserId)]??pages.nico;const card=c.locator('.fp-choice__card').first();if(await card.count())await card.click({force:true,timeout:1000}).catch(()=>{});}
  else if(m.status==='lauf'||m.status==='uebung'){
   for(const n of ['nico','selina','lukas']){const task=pages[n].locator('.fp-pad__task');if(!(await task.count()))continue;
    if(m.phone?.mode==='number'||m.phone?.mode==='estimate'){const inp=task.locator('input[type=number]:visible').first();if(await inp.count())await inp.fill('5').catch(()=>{});const sub=task.getByRole('button',{name:/Tippen|Schätzen/});if(await sub.count())await sub.click({force:true,timeout:800}).catch(()=>{});continue;}
    if(m.phone?.mode==='range'){const sub=task.getByRole('button',{name:/Bestätigen/});if(await sub.count())await sub.click({force:true,timeout:800}).catch(()=>{});continue;}
    const btn=task.locator('button:visible').first();if(await btn.count())await btn.click({force:true,timeout:500}).catch(()=>{});
   }
  }
  await new Promise(r=>setTimeout(r,300)); continue;
 }
 if(s.phase==='gabelung'){const btn=p.locator('.fp-pad__junction button').first();if(await btn.count())await btn.click({force:true,timeout:1000}).catch(()=>{});await new Promise(r=>setTimeout(r,500));continue;}
 if(s.phase==='feld'){const btn=p.getByRole('button',{name:'Weiter',exact:true});if(await btn.count())await btn.click({force:true,timeout:1000}).catch(()=>{});await new Promise(r=>setTimeout(r,600));continue;}
 if(s.phase==='wurf'){const btn=p.getByRole('button',{name:/Würfeln/});if(await btn.count())await btn.click({force:true,timeout:1000}).catch(()=>{});await new Promise(r=>setTimeout(r,2500));continue;}
 if(s.phase==='duell'){for(const n of ['nico','selina','lukas']){const r=pages[n].getByRole('button',{name:'Bereit',exact:true});if(await r.count())await r.click({force:true,timeout:500}).catch(()=>{});}await new Promise(r=>setTimeout(r,2000));continue;}
 await new Promise(r=>setTimeout(r,500));
}
const s=await state(); const f=s.familieparty; console.log('FINAL',JSON.stringify({phase:s.phase,round:s.round,coins:f.coins,keys:f.keys,ranking:s.ranking,log:s.log}));
await tv.screenshot({path:'screenshots/runde-i/final-tv3.png',fullPage:true});for(const n of Object.keys(pages))await pages[n].screenshot({path:`screenshots/runde-i/final3-${n}.png`,fullPage:true}); await b.close();
