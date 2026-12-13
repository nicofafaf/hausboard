import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
for(const [w,h,label] of [[1280,720,'1280'],[1920,1080,'1920']]){
 const context=await browser.newContext({viewport:{width:w,height:h}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
 const page=await context.newPage(); const errs=[]; page.on('pageerror',e=>errs.push(String(e)));
 const res=await page.goto('http://127.0.0.1:3006/woche',{waitUntil:'networkidle'}); await page.waitForTimeout(1200);
 const info=await page.evaluate(()=>{const vis=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};return {inner:[innerWidth,innerHeight],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],wtv:!!document.querySelector('.wtv'),detail:!!document.querySelector('.detail__main'),small:[...document.querySelectorAll('*')].filter(vis).filter(el=>el.children.length===0&&el.textContent.trim()&&parseFloat(getComputedStyle(el).fontSize)<28).slice(0,20).map(el=>({fs:getComputedStyle(el).fontSize,t:el.textContent.trim().slice(0,40),cls:el.className})),clip:[...document.querySelectorAll('*')].filter(vis).filter(el=>el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2).slice(0,10).map(el=>({tag:el.tagName,cls:el.className,sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight})),text:document.body.innerText.replace(/\n+/g,' | ').slice(0,250)};});
 console.log(label,res.status(),JSON.stringify(info)); await page.screenshot({path:`screenshots/runde-g/after1-${label}-woche-admin.png`}); await context.close();
}
await browser.close();
