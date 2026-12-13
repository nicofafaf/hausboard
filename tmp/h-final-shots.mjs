import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
for(const [route,name] of [['/mein-verlauf','mein-verlauf'],['/heute','heute'],['/haus','haus'],['/haus/kueche','kueche']]){
 const context=await browser.newContext({viewport:{width:390,height:844}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
 const page=await context.newPage(); const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
 const res=await page.goto('http://127.0.0.1:3006'+route,{waitUntil:'networkidle'}); await page.waitForTimeout(400);
 console.log(route,res.status(),'errs',errs,'scroll',await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]));
 if(route==='/haus/kueche') await page.locator('.detail__main').evaluate(e=>e.scrollTop=e.scrollHeight);
 await page.screenshot({path:`screenshots/runde-h/${name}-390.png`,fullPage:true});
 await context.close();
}
await browser.close();
