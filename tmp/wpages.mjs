import fs from 'node:fs';
import { chromium } from 'playwright-core';
const token=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
for(const [w,h,label] of [[1280,720,'1280'],[1920,1080,'1920']]){
 const context=await browser.newContext({viewport:{width:w,height:h}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
 const page=await context.newPage(); await page.goto('http://127.0.0.1:3006/woche',{waitUntil:'networkidle'}); await page.waitForTimeout(800);
 for(let i=0;i<4;i++){
  const info=await page.evaluate(()=>({doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],page:document.querySelector('.wtv__page')?.textContent,text:document.querySelector('.wtv__stage')?.innerText.replace(/\n+/g,' | ').slice(0,160)}));
  console.log(label,i+1,JSON.stringify(info));
  if(label==='1280') await page.screenshot({path:`screenshots/runde-g/after1-1280-woche-p${i+1}.png`});
  if(i<3) await page.keyboard.press('ArrowRight');
 }
 await context.close();
}
await browser.close();
