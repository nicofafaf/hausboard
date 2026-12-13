import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3008';
const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/playlibs/lib', FONTCONFIG_PATH:'/tmp/spfonts'} });
const page = await browser.newPage({ viewport:{ width:1280, height:720 } });
await page.goto(`${BASE}/packs/tv?code=7974`, { waitUntil:'domcontentloaded' });
await page.waitForSelector('.packtv__fan', { timeout:20000 });
const info = await page.evaluate(() => {
  const pick = (sel) => { const el=document.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {sel, x:Math.round(r.x), w:Math.round(r.width), h:Math.round(r.height), padding:cs.padding, box:cs.boxSizing, display:cs.display, maxW:cs.maxWidth, width:cs.width, scrollW:document.documentElement.scrollWidth}; };
  return [pick('body'), pick('.packtv'), pick('.packtv__fan'), pick('.packtv__fan li'), pick('.dishcard'), pick('.packtv__head')];
});
console.log(JSON.stringify(info,null,1));
await browser.close();
