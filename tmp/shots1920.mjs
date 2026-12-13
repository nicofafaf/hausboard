import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
for(const [route,name] of [['/tv','tv'],['/tv/essen','essen'],['/tv/essen/sammlung','sammlung'],['/tv/familieparty','familieparty'],['/tv/essen/alltag','alltag'],['/tv/essen/feierabend','feierabend']]){
 const context=await browser.newContext({viewport:{width:1920,height:1080}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
 const page=await context.newPage(); await page.goto('http://127.0.0.1:3006'+route,{waitUntil:'networkidle'}); await page.waitForTimeout(700); await page.screenshot({path:`screenshots/runde-g/after1-1920-${name}.png`}); await context.close();
}
await browser.close();
