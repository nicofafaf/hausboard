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
const info = await page.evaluate(() => {
  const t = document.querySelector('.band__slot.is-target');
  const body = t?.querySelector('.dishcard__body');
  const r = (el) => { const b = el.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height), w: Math.round(b.width) }; };
  return {
    ingredients: [...(t?.querySelectorAll('.dishcard__ingredients li') ?? [])].map((li)=>li.textContent),
    ingDisplay: t ? getComputedStyle(t.querySelector('.dishcard__ingredients') ?? body).display : null,
    card: t ? r(t) : null,
    art: t?.querySelector('.dishcard__art') ? r(t.querySelector('.dishcard__art')) : null,
    body: body ? r(body) : null,
    serial: t?.querySelector('.dishcard__serial') ? r(t.querySelector('.dishcard__serial')) : null,
    band: document.querySelector('.band') ? r(document.querySelector('.band')) : null,
    main: document.querySelector('.packs__reveal') ? r(document.querySelector('.packs__reveal')) : null,
    scrollH: document.documentElement.scrollHeight,
  };
});
console.log(JSON.stringify(info,null,1));
await browser.close();
