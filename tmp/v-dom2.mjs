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
await page.waitForSelector('.band__slot.is-snapped', { timeout:10000 });
await page.waitForTimeout(200);
await page.screenshot({ path:'screenshots/runde-v/390-karte.png', clip:{ x:88, y:430, width:214, height:190 } });
const info = await page.evaluate(() => {
  const card = document.querySelector('.band__slot.is-target .dishcard');
  const body = card.querySelector('.dishcard__body');
  const rows = [...body.children].map((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { cls: el.className, y: Math.round(r.y), h: Math.round(r.height), display: cs.display, opacity: cs.opacity, vis: cs.visibility, text: (el.textContent||'').slice(0,30) };
  });
  const br = body.getBoundingClientRect();
  return { body: { y: Math.round(br.y), h: Math.round(br.height) }, rows, html: body.innerHTML.slice(0, 200) };
});
console.log(JSON.stringify(info,null,1));
await browser.close();
