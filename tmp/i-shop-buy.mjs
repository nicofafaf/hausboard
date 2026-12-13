import fs from 'node:fs'; import { chromium } from 'playwright-core'; const code=JSON.parse(fs.readFileSync('/tmp/runde-i-room.json','utf8')).code; const tok=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});const c=await b.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:'hausboard_session',value:tok,domain:'127.0.0.1',path:'/'}]);const p=await c.newPage();await p.goto(`http://127.0.0.1:3006/spiele/familieparty/${code}`,{waitUntil:'networkidle'});await p.waitForTimeout(500);
const d=p.locator('details').nth(1); await d.locator('summary').click(); await p.waitForTimeout(300);
console.log('buttons',(await p.getByRole('button').allTextContents()).slice(-12));
const buy=d.getByRole('button',{name:'Kaufen'}).first(); console.log('buy count',await buy.count(),'disabled',await buy.isDisabled().catch(()=>'?'));
if(await buy.count()&&!(await buy.isDisabled())){await buy.click();await p.waitForTimeout(1000);}
console.log((await p.locator('body').innerText()).slice(-1800));await p.screenshot({path:'screenshots/runde-i/pad-shop-buy.png',fullPage:true});
const st=await (await fetch(`http://127.0.0.1:3006/api/spiele/${code}/state`)).json(); console.log('shop state',{coins:st.familieparty.coins,inventory:st.familieparty.inventory,shopLockReason:st.familieparty.shopLockReason,log:st.log});await b.close();
