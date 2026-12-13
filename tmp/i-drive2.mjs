import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const tokens={nico:JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token,selina:JSON.parse(fs.readFileSync('/tmp/runde-i-selina.json','utf8')).token,lukas:JSON.parse(fs.readFileSync('/tmp/runde-i-lukas.json','utf8')).token};
const ids={nico:'p:nico',selina:'p:selina',lukas:'p:lukas'};
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const pages={}; const errs=[];
for(const name of Object.keys(tokens)){const c=await b.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:'hausboard_session',value:tokens[name],domain:'127.0.0.1',path:'/'}]);const p=await c.newPage();p.on('pageerror',e=>errs.push(name+':'+e));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('vibrate'))errs.push(name+':'+m.text())});await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});pages[name]=p;}
const tc=await b.newContext({viewport:{width:1280,height:720}}); const tv=await tc.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'});
async function state(){const r=await fetch(`http://127.0.0.1:3006/api/spiele/${code}/state`);return r.json();}
function nameOf(id){return Object.entries(ids).find(([,v])=>v===id)?.[0]??'nico';}
let last='', shots=0;
for(let i=0;i<500;i++){
 const s=await state(); const fp=s.familieparty; const cur=nameOf(fp.turnId); const p=pages[cur]; const mini=fp.minigame;
 const tag=`${s.phase} r${s.round} ${cur} ${mini?.status??'-'}`; if(tag!==last){console.log(i,tag,'coins',Object.values(fp.coins),'keys',Object.values(fp.keys).map(k=>k.haus+k.golden+k.rostig));last=tag;}
 if(s.phase==='ergebnis'){console.log('DONE');break;}
 if(s.phase==='finale'){
   const fid=fp.finale?.currentId; const pp=pages[nameOf(fid)]??p;
   const btns=pp.locator('.fp-pad__task button:visible, .fp-pad__bigtap:visible'); if(await btns.count()) await btns.first().click(); else {const b2=pp.getByRole('button',{name:/Tippen|JETZT|Bereit/});if(await b2.count())await b2.first().click();}
   await new Promise(r=>setTimeout(r,400)); continue;
 }
 if(mini){
  if(mini.status==='angebot'){
    const known=tv.getByRole('button',{name:'Kenne ich',exact:true}); if(await known.count()) await known.click(); else await tv.waitForTimeout(300);
  } else if(mini.status==='auswahl'){
    const chooser=pages[nameOf(mini.chooserId)]??pages.nico; const card=chooser.locator('.fp-choice__card').first(); if(await card.count()) await card.click(); else await chooser.waitForTimeout(200);
  } else if(mini.status==='wetten'){ await new Promise(r=>setTimeout(r,800)); }
  else if(mini.status==='lauf'||mini.status==='uebung'){
    for(const n of ['nico','selina','lukas']){const pp=pages[n];const task=pp.locator('.fp-pad__task');if(!(await task.count()))continue;
      if(mini.phone?.mode==='number'||mini.phone?.mode==='estimate'){const inp=task.locator('input[type=number]:visible').first();if(await inp.count()){await inp.fill('5');const sub=task.getByRole('button',{name:/Tippen|Schätzen/});if(await sub.count())await sub.click();}continue;}
      if(mini.phone?.mode==='range'){const sub=task.getByRole('button',{name:/Bestätigen/});if(await sub.count())await sub.click();continue;}
      const btns=task.locator('button:visible');if(await btns.count()){await btns.first().click();}
    }
  } else if(mini.status==='ergebnis'){ await new Promise(r=>setTimeout(r,500)); }
  await new Promise(r=>setTimeout(r,250)); continue;
 }
 if(s.phase==='gabelung'){const btn=p.locator('.fp-pad__junction button').first();if(await btn.count())await btn.click();await new Promise(r=>setTimeout(r,500));continue;}
 if(s.phase==='feld'){const btn=p.getByRole('button',{name:'Weiter',exact:true});if(await btn.count())await btn.click();await new Promise(r=>setTimeout(r,600));continue;}
 if(s.phase==='wurf'){const btn=p.getByRole('button',{name:/Würfeln/});if(await btn.count())await btn.click();else{console.log('NO ROLL',cur);break;}await new Promise(r=>setTimeout(r,2600));continue;}
 if(s.phase==='duell'){for(const n of ['nico','selina','lukas']){const rdy=pages[n].getByRole('button',{name:'Bereit',exact:true});if(await rdy.count())await rdy.click();}await new Promise(r=>setTimeout(r,2500));continue;}
 await new Promise(r=>setTimeout(r,500));
}
const s=await state();const fp=s.familieparty;console.log('FINAL',JSON.stringify({phase:s.phase,round:s.round,coins:fp.coins,keys:fp.keys,ranking:s.ranking,log:s.log}));
await tv.screenshot({path:'screenshots/runde-i/final-tv2.png',fullPage:true});for(const n of Object.keys(pages))await pages[n].screenshot({path:`screenshots/runde-i/final2-${n}.png`,fullPage:true});
console.log('errs',errs.slice(0,8));await b.close();
