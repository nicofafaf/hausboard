import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const errs=[];
for(const name of ['selina','lukas']){
 const token=JSON.parse(fs.readFileSync(`/tmp/runde-i-${name}.json`,'utf8')).token;
 const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(500);
 console.log(name,'buttons',await p.getByRole('button').allTextContents());
 const ready=p.getByRole('button',{name:'Bereit',exact:true}); if(await ready.count()){await ready.click(); await p.waitForTimeout(600);}
 console.log(name,'after ready',(await p.locator('body').innerText()).slice(0,1200)); await p.screenshot({path:`screenshots/runde-i/pad-${name}-duel.png`,fullPage:true}); await c.close();
}
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(1500); console.log('tv',(await tv.locator('body').innerText()).slice(0,2000)); await tv.screenshot({path:'screenshots/runde-i/tv-duel.png',fullPage:true});
console.log('errs',errs); await b.close();
