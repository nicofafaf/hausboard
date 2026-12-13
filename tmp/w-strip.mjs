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
  const r = (el) => { const b = el.getBoundingClientRect(); return { x:Math.round(b.x), w:Math.round(b.width) }; };
  const strips = [...document.querySelectorAll('.strip')];
  return {
    container: (() => { const el = document.querySelector('.start__strips'); const cs = getComputedStyle(el); return { ...r(el), cols: cs.gridTemplateColumns }; })(),
    strips: strips.map((s) => { const cs = getComputedStyle(s); const t = s.querySelector('.strip__track'); return { ...r(s), cols: cs.gridTemplateColumns, track: { ...r(t), overflow: getComputedStyle(t).overflowX, flex: getComputedStyle(s.querySelector('.strip__card')).flex } }; }),
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
