import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const tok=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:tok,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(400);
console.log('buttons',await p.getByRole('button').allTextContents()); console.log('text',(await p.locator('body').innerText()).slice(0,2000));
await p.screenshot({path:'screenshots/runde-i/pad-choice.png',fullPage:true});
// Prefer a time card, first available card button
const cards=p.locator('.fp-pad__duel, .fp-card, button').filter({hasText:/SEKUNDEN/i});
console.log('seconds cards',await cards.count());
const card=p.locator('.fp-pad__cards button, button.fp-card, button').filter({hasText:/SEKUNDEN/i}).first();
if(await card.count()){console.log('card text',await card.innerText()); await card.click(); await p.waitForTimeout(1500);}
console.log('after h1',await p.locator('h1').first().textContent(),'buttons',await p.getByRole('button').allTextContents()); console.log('after text',(await p.locator('body').innerText()).slice(0,2000));
await p.screenshot({path:'screenshots/runde-i/pad-minigame.png',fullPage:true});
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(1000); console.log('tv text',(await tv.locator('body').innerText()).slice(0,2200)); await tv.screenshot({path:'screenshots/runde-i/tv-minigame.png',fullPage:true});
console.log('errs',errs); await b.close();
