import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3008';
const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/playlibs/lib', FONTCONFIG_PATH:'/tmp/spfonts'} });
const page = await browser.newPage({ viewport:{ width:390, height:844 } });
await page.goto(BASE, { waitUntil:'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state:'visible', timeout:20000 });
for (const d of '28660') { await page.getByRole('button', { name:`Ziffer ${d}`, exact:true }).first().click(); await page.waitForTimeout(120); }
await page.getByRole('button', { name:'Code bestätigen', exact:true }).first().click();
await page.waitForTimeout(2200);
await page.goto(BASE+'/packs', { waitUntil:'domcontentloaded' });
await page.waitForTimeout(1500);
await page.locator('.packs__rip').click();
await page.getByRole('button', { name:'Sieben Karten ansehen', exact:true }).waitFor({ state:'visible', timeout:20000 });
await page.getByRole('button', { name:'Sieben Karten ansehen', exact:true }).click();
await page.waitForSelector('.reveal__fan', { timeout:50000 });
await page.locator('.reveal__fanbtn').first().click();
await page.waitForSelector('.dishsheet__panel', { timeout:5000 });
await page.waitForTimeout(500);
const info = await page.evaluate(() => {
  const panel = document.querySelector('.dishsheet__panel');
  const pr = panel.getBoundingClientRect();
  const acts = panel.querySelector('.dishsheet__actions');
  const ar = acts.getBoundingClientRect();
  const btn = acts.querySelector('button').getBoundingClientRect();
  const top = document.elementFromPoint(btn.x + btn.width/2, btn.y + btn.height/2);
  return {
    panel: { y: Math.round(pr.y), h: Math.round(pr.height), scrollH: panel.scrollHeight, clientH: panel.clientHeight },
    actions: { y: Math.round(ar.y), h: Math.round(ar.height) },
    btn: { y: Math.round(btn.y), h: Math.round(btn.height) },
    topAtBtn: top ? `${top.className}|${top.tagName}` : null,
    sheetZ: getComputedStyle(document.querySelector('.dishsheet')).zIndex,
    pageZ: document.querySelector('.pageaction') ? getComputedStyle(document.querySelector('.pageaction')).zIndex : null,
  };
});
console.log(JSON.stringify(info,null,1));
await page.screenshot({ path:'screenshots/runde-v/390-inspektor.png' });
await browser.close();
