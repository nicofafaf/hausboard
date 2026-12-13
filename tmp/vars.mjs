import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1920,height:1080}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
const page=await context.newPage(); await page.goto('http://127.0.0.1:3006/tv',{waitUntil:'networkidle'}); await page.waitForTimeout(500);
console.log(JSON.stringify(await page.evaluate(()=>{const root=document.querySelector('.tv-root'),p=document.querySelector('.tvx-person__points');const c=getComputedStyle(root),pc=getComputedStyle(p);return {rootFont:c.fontSize,typeText:c.getPropertyValue('--type-text'),typeValue:c.getPropertyValue('--type-value'),pointFont:pc.fontSize,pointTextVar:pc.getPropertyValue('--type-text'),pointValueVar:pc.getPropertyValue('--type-value'),htmlFont:getComputedStyle(document.documentElement).fontSize,bodyFont:getComputedStyle(document.body).fontSize,parentFont:getComputedStyle(p.parentElement).fontSize,styleSheets:[...document.styleSheets].map(s=>s.href).filter(Boolean)};}),null,2));
await browser.close();
