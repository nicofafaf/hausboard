import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const tok=JSON.parse(fs.readFileSync('/tmp/runde-i-lukas.json','utf8')).token;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:tok,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(500);
await p.getByRole('button',{name:/Würfeln/}).click(); await p.waitForTimeout(3500);
console.log('after roll buttons',await p.getByRole('button').allTextContents()); console.log('text',(await p.locator('body').innerText()).slice(0,1600));
await p.screenshot({path:'screenshots/runde-i/pad-lukas-field.png',fullPage:true});
const next=p.getByRole('button',{name:'Weiter',exact:true}); if(await next.count()){await next.click(); await p.waitForTimeout(1200);}
console.log('after next h1',await p.locator('h1').first().textContent(),'buttons',await p.getByRole('button').allTextContents()); console.log('text2',(await p.locator('body').innerText()).slice(0,1800));
await p.screenshot({path:'screenshots/runde-i/pad-after-lukas.png',fullPage:true});
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(1000); console.log('tv',(await tv.locator('body').innerText()).slice(0,1800)); await tv.screenshot({path:'screenshots/runde-i/tv-after-lukas.png',fullPage:true});
console.log('errs',errs); await b.close();
