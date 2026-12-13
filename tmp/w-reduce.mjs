import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3008';
const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/playlibs/lib', FONTCONFIG_PATH:'/tmp/spfonts'} });
const page = await browser.newPage({ viewport:{ width:390, height:844 }, reducedMotion:'reduce' });
await page.goto(BASE, { waitUntil:'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state:'visible', timeout:20000 });
for (const d of '28660') { await page.getByRole('button', { name:`Ziffer ${d}`, exact:true }).first().click(); await page.waitForTimeout(120); }
await page.getByRole('button', { name:'Code bestätigen', exact:true }).first().click();
await page.waitForTimeout(2200);
await page.goto(BASE+'/', { waitUntil:'domcontentloaded' });
await page.waitForTimeout(900);
const info = await page.evaluate(() => ({
  running: document.getAnimations().map((a) => a.animationName ?? a.id ?? 'js'),
  tile: document.querySelector('.start__tile')?.getAnimations().length,
  light: document.querySelector('.start__licht')?.getAnimations().length,
  count: [...document.querySelectorAll('.start__num')].map((el) => ({ v: el.textContent, ms: el.getAttribute('data-count-ms') })),
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
}));
console.log(JSON.stringify(info));
await browser.close();
