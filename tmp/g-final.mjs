import fs from 'node:fs';
import { chromium } from 'playwright-core';
const tv=JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8')).token;
const admin=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const routes=[['/tv','tv'],['/tv/essen','tv'],['/tv/essen/alltag','tv'],['/tv/essen/feierabend','tv'],['/tv/essen/sammlung','tv'],['/woche','admin'],['/tv/familieparty','tv']];
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const report={};
for(const [w,h,label] of [[1280,720,'1280'],[1920,1080,'1920']]){
 for(const [route,who] of routes){
  const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1});
  await context.addCookies([{name:'hausboard_session',value:who==='tv'?tv:admin,domain:'127.0.0.1',path:'/'}]);
  const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(String(e))); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const res=await page.goto('http://127.0.0.1:3006'+route,{waitUntil:'networkidle'}); await page.waitForTimeout(900);
  const measure=async()=>page.evaluate(()=>{
    const vis=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
    return {url:location.pathname,inner:[innerWidth,innerHeight],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
      small:[...document.querySelectorAll('*')].filter(vis).filter(el=>el.children.length===0&&el.textContent.trim()&&parseFloat(getComputedStyle(el).fontSize)<28).slice(0,15).map(el=>({fs:getComputedStyle(el).fontSize,t:el.textContent.trim().slice(0,50),cls:typeof el.className==='string'?el.className.slice(0,40):''})),
      targets:[...document.querySelectorAll('a,button,input,select,textarea,[role=button]')].filter(vis).filter(el=>{const r=el.getBoundingClientRect();return r.width<44||r.height<44}).slice(0,15).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,40):'',w:Math.round(el.getBoundingClientRect().width),h:Math.round(el.getBoundingClientRect().height),t:el.textContent.trim().slice(0,30)})),
      over:[...document.querySelectorAll('*')].filter(vis).filter(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2).slice(0,15).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,50):'',sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight})),
      wtv:!!document.querySelector('.wtv'),text:document.body.innerText.replace(/\n+/g,' | ').slice(0,220)};
  });
  const info=await measure();
  if(route==='/woche'){
    info.pages=[];
    for(let i=0;i<4;i++){
      const p=await measure(); info.pages.push({n:i+1,page:p.url,doc:p.doc,small:p.small.length,over:p.over.length});
      if(label==='1280') await page.screenshot({path:`screenshots/runde-g/final-1280-woche-p${i+1}.png`});
      if(i<3) await page.keyboard.press('ArrowRight');
    }
  }
  report[label+' '+route]={status:res.status(),...info,errors:[...new Set(errors)].slice(0,5)};
  await page.screenshot({path:`screenshots/runde-g/final-${label}-${route.replaceAll('/','-').replace(/^-/,'')||'root'}.png`});
  await context.close();
 }
}
fs.writeFileSync('/tmp/runde-g/final.json',JSON.stringify(report,null,2));
for(const [k,v] of Object.entries(report)) console.log(k,v.status,'inner',v.inner.join('x'),'doc',v.doc.join('x'),'small',v.small.length,'targets',v.targets.length,'over',v.over.length,'errors',v.errors.length, v.pages?JSON.stringify(v.pages):'');
await browser.close();
