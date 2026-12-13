import fs from 'node:fs';
import { chromium } from 'playwright-core';
const sessions = {
  tv: JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8')).token,
  admin: JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token,
};
const base='http://127.0.0.1:3007';
const routes=[['/tv','tv'],['/tv/essen','tv'],['/tv/essen/alltag','tv'],['/tv/essen/feierabend','tv'],['/tv/essen/sammlung','tv'],['/woche','admin'],['/tv/familieparty','tv']];
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
for(const [w,h,label] of [[1280,720,'1280'],[1920,1080,'1920']]){
  for(const [route,who] of routes){
    const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1});
    await context.addCookies([{name:'hausboard_session',value:sessions[who],domain:'127.0.0.1',path:'/'}]);
    const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(String(e)));
    const res=await page.goto(base+route,{waitUntil:'networkidle'}).catch(e=>({status:()=>'ERR '+e.message}));
    await page.waitForTimeout(900);
    const info=await page.evaluate(()=>{
      const vis=el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
      const small=[...document.querySelectorAll('*')].filter(vis).filter(el=>el.children.length===0&&el.textContent.trim()&&parseFloat(getComputedStyle(el).fontSize)<28).slice(0,20).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,40):'',fs:getComputedStyle(el).fontSize,t:el.textContent.trim().slice(0,40)}));
      const targets=[...document.querySelectorAll('a,button,input,select,textarea,[role=button]')].filter(vis).filter(el=>{const r=el.getBoundingClientRect();return r.width<44||r.height<44}).slice(0,20).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,40):'',w:Math.round(el.getBoundingClientRect().width),h:Math.round(el.getBoundingClientRect().height),t:el.textContent.trim().slice(0,30)}));
      const clipped=[...document.querySelectorAll('*')].filter(vis).filter(el=>el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2).slice(0,20).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,50):'',sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight}));
      return {url:location.pathname,inner:[innerWidth,innerHeight],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],small,targets,clipped,text:document.body.innerText.replace(/\n+/g,' | ').slice(0,250)};
    });
    console.log(label,route,res.status(),'doc',info.doc.join('x'),'small',info.small.length,'targets',info.targets.length,'clip',info.clipped.length,'errors',errors.length);
    if(label==='1280') await page.screenshot({path:`screenshots/runde-g/after1-1280-${route.replaceAll('/','-').replace(/^-/,'')}.png`});
    fs.writeFileSync(`/tmp/runde-g/after1-${label}-${route.replaceAll('/','-').replace(/^-/,'')||'root'}.json`,JSON.stringify(info,null,2));
    await context.close();
  }
}
await browser.close();
