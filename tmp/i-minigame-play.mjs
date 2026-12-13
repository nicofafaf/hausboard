import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const errs=[];
for(const name of ['nico','selina','lukas']){
 const tok=name==='nico'?JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token:JSON.parse(fs.readFileSync(`/tmp/runde-i-${name}.json`,'utf8')).token;
 const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:tok,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(400);
 console.log(name,'buttons',await p.getByRole('button').allTextContents());
 const answer=p.getByRole('button',{name:'Heilbronn',exact:true}); if(await answer.count()){await answer.click(); await p.waitForTimeout(300); console.log(name,'clicked');}
 else console.log(name,'no Heilbronn');
 await p.screenshot({path:`screenshots/runde-i/pad-${name}-minigame.png`,fullPage:true}); await c.close();
}
await new Promise(r=>setTimeout(r,8000));
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(800); console.log('tv',(await tv.locator('body').innerText()).slice(0,2200)); await tv.screenshot({path:'screenshots/runde-i/tv-minigame-result.png',fullPage:true});
console.log('errs',errs); await b.close();
