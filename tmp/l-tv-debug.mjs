import { chromium } from 'playwright-core';
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
const p=await browser.newPage({viewport:{width:1280,height:720}});
await p.goto('http://127.0.0.1:3007/familieparty/spiel/tv?code=146250',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(1500);
console.log(await p.evaluate(()=>{
 const out=[];
 for (const sel of ['h1','h2','.fp-tv__title','.fp-tv__kicker','.fp-board','.fp-hud','header']) {
  document.querySelectorAll(sel).forEach((el)=>{const r=el.getBoundingClientRect(); const s=getComputedStyle(el); out.push({sel,text:(el.textContent||'').trim().slice(0,50),top:Math.round(r.top),left:Math.round(r.left),bottom:Math.round(r.bottom),pos:s.position,z:s.zIndex,display:s.display})});
 }
 return {out, scrollHeight:document.scrollingElement?.scrollHeight, innerHeight};
}));
await p.screenshot({path:'screenshots/runde-l/00-tv-debug.png'});
await browser.close();
