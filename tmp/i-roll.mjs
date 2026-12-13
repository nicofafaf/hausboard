import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const admin=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:admin.token,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});
await p.getByRole('button',{name:/Würfeln/}).click(); await p.waitForTimeout(4000);
console.log('h1',await p.locator('h1').first().textContent()); console.log('buttons',await p.getByRole('button').allTextContents()); console.log('text',(await p.locator('body').innerText()).slice(0,2200)); console.log('errs',errs);
await p.screenshot({path:'screenshots/runde-i/pad-after-roll.png',fullPage:true});
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(800); console.log('tv h1',await tv.locator('h1').first().textContent().catch(()=>'')); console.log('tv text',(await tv.locator('body').innerText()).slice(0,1600)); await tv.screenshot({path:'screenshots/runde-i/tv-after-roll.png',fullPage:true});
await b.close();
