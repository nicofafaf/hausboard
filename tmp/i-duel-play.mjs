import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const errs=[];
async function open(name){const token=JSON.parse(fs.readFileSync(`/tmp/runde-i-${name}.json`,'utf8')).token;const c=await b.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});return {c,p};}
const A=await open('selina'), B=await open('lukas');
console.log('A buttons',await A.p.getByRole('button').allTextContents(),'B buttons',await B.p.getByRole('button').allTextContents());
for(const {p} of [A,B]) { const h=p.getByRole('button',{name:'Halten',exact:true}); if(await h.count()) await h.click(); }
await A.p.waitForTimeout(2100);
for(const {p} of [A,B]) { const r=p.getByRole('button',{name:'Loslassen',exact:true}); console.log('release count',await r.count()); if(await r.count()) await r.click(); }
await A.p.waitForTimeout(1500);
console.log('A after',(await A.p.locator('body').innerText()).slice(0,1400));
console.log('B after',(await B.p.locator('body').innerText()).slice(0,1000));
await A.p.screenshot({path:'screenshots/runde-i/pad-duel-round.png',fullPage:true});
const t=await b.newContext({viewport:{width:1280,height:720}}); const tv=await t.newPage(); await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'}); await tv.waitForTimeout(1000); console.log('tv',(await tv.locator('body').innerText()).slice(0,1500)); await tv.screenshot({path:'screenshots/runde-i/tv-duel-after.png',fullPage:true});
console.log('errs',errs); await b.close();
