import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3008';
const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/playlibs/lib', FONTCONFIG_PATH:'/tmp/spfonts'} });
const page = await browser.newPage({ viewport:{ width:1280, height:720 } });
await page.goto(BASE, { waitUntil:'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state:'visible', timeout:20000 });
for (const d of '28660') { await page.getByRole('button', { name:`Ziffer ${d}`, exact:true }).first().click(); await page.waitForTimeout(120); }
await page.getByRole('button', { name:'Code bestätigen', exact:true }).first().click();
await page.waitForTimeout(2200);
await page.goto(BASE+'/', { waitUntil:'domcontentloaded' });
await page.waitForTimeout(1200);
const info = await page.evaluate(() => {
  const card = document.querySelector('.strip__card');
  const title = card.querySelector('.strip__cardtitle');
  const meta = card.querySelector('.strip__cardmeta');
  const cs = getComputedStyle(title);
  const r = (el) => { const b = el.getBoundingClientRect(); return { x:Math.round(b.x), w:Math.round(b.width) }; };
  return {
    parent: { cls: card.parentElement.className, ...r(card.parentElement) }, card: r(card), title: { ...r(title), scrollW: title.scrollWidth, clientW: title.clientWidth, display: cs.display, overflow: cs.overflow, textOverflow: cs.textOverflow, whiteSpace: cs.whiteSpace },
    meta: { ...r(meta), scrollW: meta.scrollWidth, clientW: meta.clientWidth, textOverflow: getComputedStyle(meta).textOverflow },
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
