import fs from 'node:fs';
import { chromium } from 'playwright-core';
const { token } = JSON.parse(fs.readFileSync('/tmp/runde-g-tv-session.json','utf8'));
const routes = ['/tv','/tv/essen','/tv/essen/alltag','/tv/essen/feierabend','/tv/essen/sammlung','/woche','/tv/familieparty','/familieparty'];
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'] });
const out = {};
for (const [w,h,label] of [[1280,720,'1280'],[1920,1080,'1920']]) {
  const context = await browser.newContext({ viewport: { width:w, height:h }, deviceScaleFactor: 1 });
  await context.addCookies([{ name:'hausboard_session', value:token, domain:'127.0.0.1', path:'/' }]);
  const page = await context.newPage();
  const errors=[]; page.on('pageerror',e=>errors.push(String(e))); page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
  for (const route of routes) {
    const res = await page.goto('http://127.0.0.1:3006'+route, { waitUntil:'networkidle' }).catch(e=>({status:()=>'ERR '+e.message}));
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => {
      const de=document.documentElement, b=document.body;
      const vis=(el)=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0};
      const over=[...document.querySelectorAll('*')].filter(vis).filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).slice(0,12).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,60):'',sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight}));
      const small=[...document.querySelectorAll('*')].filter(vis).filter(el=>el.children.length===0&&el.textContent.trim()&&parseFloat(getComputedStyle(el).fontSize)<28).slice(0,12).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,40):'',fs:getComputedStyle(el).fontSize,t:el.textContent.trim().slice(0,30)}));
      const targets=[...document.querySelectorAll('a,button,input,select,textarea,[role=button]')].filter(vis).filter(el=>{const r=el.getBoundingClientRect();return r.width<44||r.height<44}).slice(0,12).map(el=>({tag:el.tagName,cls:typeof el.className==='string'?el.className.slice(0,40):'',w:Math.round(el.getBoundingClientRect().width),h:Math.round(el.getBoundingClientRect().height),t:el.textContent.trim().slice(0,30)}));
      return {url:location.pathname+location.search,title:document.title,inner:[innerWidth,innerHeight],doc:[de.scrollWidth,de.scrollHeight],body:[b.scrollWidth,b.scrollHeight],over,small,targets,text:b.innerText.replace(/\n+/g,' | ').slice(0,300)};
    });
    out[label+' '+route]={status:res.status?res.status():'?',...info,errors:[...new Set(errors)].slice(0,5)};
    await page.screenshot({path:`screenshots/runde-g/before-${label}-${route.replaceAll('/','-').replace(/^-/,'')||'root'}.png`});
    errors.length=0;
  }
  await context.close();
}
fs.writeFileSync('/tmp/runde-g/before.json',JSON.stringify(out,null,2));
for (const [k,v] of Object.entries(out)) console.log(k, v.status, 'inner',v.inner.join('x'),'doc',v.doc.join('x'),'over',v.over.length,'small',v.small.length,'targets',v.targets.length,'errors',v.errors.length);
await browser.close();
