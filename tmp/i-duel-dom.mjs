import fs from 'node:fs'; import { chromium } from 'playwright-core';
const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const sel=JSON.parse(fs.readFileSync('/tmp/runde-i-selina.json','utf8')).token;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']}); const c=await b.newContext({viewport:{width:390,height:844}}); await c.addCookies([{name:'hausboard_session',value:sel,domain:'127.0.0.1',path:'/'}]); const p=await c.newPage();
await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'}); await p.waitForTimeout(300);
console.log(await p.locator('.fp-pad__duel').evaluate(e=>e.outerHTML));
await p.screenshot({path:'screenshots/runde-i/duel-dom.png',fullPage:true}); await b.close();
