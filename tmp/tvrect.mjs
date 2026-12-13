import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1280,height:720}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
const page=await context.newPage(); await page.goto('http://127.0.0.1:3006/tv',{waitUntil:'networkidle'}); await page.waitForTimeout(800);
console.log(JSON.stringify(await page.evaluate(()=>{const q=s=>[...document.querySelectorAll(s)].map(el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {s,r:{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom},fs:c.fontSize,of:c.overflow,ws:c.whiteSpace,sw:el.scrollWidth,cw:el.clientWidth}});return {footer:q('.tv-footer'),team:q('.tv-team'),points:q('.tv-points'),point:q('.tv-point'),name:q('.tv-point__name'),value:q('.tv-point__value'),root:q('.tv-root')};}),null,2));
await browser.close();
