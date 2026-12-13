import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3008';
const browser = await chromium.launch({ executablePath:'/tmp/chromium', args:['--no-sandbox'], env:{...process.env, LD_LIBRARY_PATH:'/tmp/playlibs/lib', FONTCONFIG_PATH:'/tmp/spfonts'} });
const page = await browser.newPage({ viewport:{ width:390, height:844 }, deviceScaleFactor:2 });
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
await page.waitForSelector('.band__slot.is-snapped', { timeout:10000 });
await page.waitForTimeout(300);
const t = page.locator('.band__slot.is-target');
await t.screenshot({ path:'screenshots/runde-v/390-karte.png' });
const info = await page.evaluate(() => {
  const li = document.querySelector('.band__slot.is-target .dishcard__ingredients li');
  if (!li) return { none:true };
  const r = li.getBoundingClientRect();
  const top = document.elementFromPoint(r.x + 4, r.y + r.height/2);
  return { rect:{ y:Math.round(r.y), h:Math.round(r.height), w:Math.round(r.width) }, text: li.textContent, color: getComputedStyle(li).color, font: getComputedStyle(li).fontSize, top: top ? top.className + '/' + top.tagName : null };
});
console.log(JSON.stringify(info));
await page.screenshot({ path:'screenshots/runde-v/390-band.png' });
await browser.close();
