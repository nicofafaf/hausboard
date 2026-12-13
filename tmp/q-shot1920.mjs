import { chromium } from 'playwright-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
for (const [w,h] of [[1280,720],[1920,1080]]) {
  const p=await b.newPage({viewport:{width:w,height:h}});
  await p.goto(`http://127.0.0.1:3008/familieparty/spiel/tv?code=${process.argv[2]??'604938'}`,{waitUntil:'domcontentloaded'});
  await sleep(2500);
  console.log(w, JSON.stringify(await p.evaluate(()=>{
    const q=(s)=>{const el=document.querySelector(s); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),font:cs.fontSize,text:(el.textContent||'').trim().slice(0,30)};};
    return {head:q('.fp-tv__head'), kicker:q('.fp-tv__kicker'), title:q('.fp-tv__title')};
  })));
  await p.screenshot({path:`screenshots/runde-q/head-${w}.png`});
  await p.close();
}
await b.close();
