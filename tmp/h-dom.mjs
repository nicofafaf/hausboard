import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
const page=await context.newPage(); await page.goto('http://127.0.0.1:3006/heute',{waitUntil:'networkidle'}); await page.getByRole('button',{name:/Aufgabe/}).click(); await page.waitForTimeout(200);
console.log(JSON.stringify(await page.evaluate(()=>{const q=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e),r=e.getBoundingClientRect();return {s,cls:e.className,of:c.overflowY,pos:c.position,h:r.height,sh:e.scrollHeight,ch:e.clientHeight,top:r.top,bottom:r.bottom}};return {body:getComputedStyle(document.body).overflow,html:getComputedStyle(document.documentElement).overflow,main:q('.detail__main'),detail:q('.detail'),quick:q('.quick'),box:q('.quick__box'),form:q('.quick__form'),nav:q('.appnav, .tabbar, nav')};}),null,2));
await page.evaluate(()=>{const e=document.querySelector('.detail__main');if(e)e.scrollTop=e.scrollHeight}); await page.waitForTimeout(100); await page.screenshot({path:'screenshots/runde-h/quick-scrolled-390.png'});
await browser.close();
