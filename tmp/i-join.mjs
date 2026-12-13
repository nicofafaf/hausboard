import fs from 'node:fs';
import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code;
const admin=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8'));
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const errors=[];
async function ctxFor(token,w,h){const c=await b.newContext({viewport:{width:w,height:h}}); if(token) await c.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage(); p.on('pageerror',e=>errors.push(String(e))); p.on('console',m=>{if(m.type()==='error')errors.push(m.text())}); return {c,p};}
for(const name of ['selina','lukas']){const tok=JSON.parse(fs.readFileSync(`/tmp/runde-i-${name}.json`,'utf8')).token;const {c,p}=await ctxFor(tok,390,844);await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});await p.waitForTimeout(700);console.log(name,'url',p.url(),'h1',await p.locator('h1').first().textContent().catch(()=>''));await p.screenshot({path:`screenshots/runde-i/pad-${name}-lobby.png`,fullPage:true});await c.close();}
const {c:tc,p:tv}=await ctxFor(null,1280,720);await tv.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}/tv`,{waitUntil:'networkidle'});await tv.waitForTimeout(800);console.log('tv',tv.url(),'h1',await tv.locator('h1').first().textContent().catch(()=>''));console.log('tv body',(await tv.locator('body').innerText()).slice(0,1200));await tv.screenshot({path:'screenshots/runde-i/tv-lobby.png',fullPage:true});
const {c:hc,p:host}=await ctxFor(admin.token,390,844);await host.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});await host.waitForTimeout(500);console.log('host buttons',await host.getByRole('button').allTextContents());await host.screenshot({path:'screenshots/runde-i/pad-host-lobby.png',fullPage:true});
console.log('errors',errors);await b.close();
