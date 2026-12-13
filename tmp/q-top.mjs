import { chromium } from 'playwright-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const code=process.argv[2]??'604938';
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto(`http://127.0.0.1:3008/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});
await sleep(2500);
console.log(JSON.stringify(await p.evaluate(()=>{
 const out=[];
 document.querySelectorAll('body *').forEach(el=>{
  const r=el.getBoundingClientRect();
  if(!r.width||!r.height||r.y>110) return;
  const t=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ').trim();
  if(!t) return;
  const cs=getComputedStyle(el);
  out.push({tag:el.tagName,cls:String(el.className).slice(0,60),t:t.slice(0,40),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),font:cs.fontSize});
 });
 return out;
}),null,1));
await b.close();
