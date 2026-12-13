import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const sel=JSON.parse(fs.readFileSync('/tmp/runde-i-selina.json','utf8')).token;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:sel,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(500);
console.log('junction count',await p.locator('.fp-pad__junction button').count());
const btn=p.locator('.fp-pad__junction button').first(); console.log('btn text',await btn.innerText()); await btn.click(); await p.waitForTimeout(2500);
console.log('after route buttons',await p.getByRole('button').allTextContents()); console.log('text',(await p.locator('body').innerText()).slice(0,1800));
await p.screenshot({path:'screenshots/runde-i/pad-selina-field.png',fullPage:true});
const next=p.getByRole('button',{name:'Weiter',exact:true}); if(await next.count()){await next.click(); await p.waitForTimeout(1000);}
console.log('after next',(await p.locator('body').innerText()).slice(0,900));
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(700); console.log('tv text',(await tv.locator('body').innerText()).slice(0,1600)); await tv.screenshot({path:'screenshots/runde-i/tv-selina-field.png',fullPage:true});
console.log('errs',errs); await b.close();
