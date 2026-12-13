import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('console', (msg) => console.log('console', msg.text()));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await sleep(800);
await page.getByRole('button', { name: 'Mehr', exact: true }).click();
await sleep(500);
await page.evaluate(() => {
  const panel = document.querySelector('.moreband__panel');
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    panel.addEventListener(type, (event) => {
      console.log(type, event.pointerType, event.clientX, event.clientY);
    });
  }
});
await page.mouse.move(200, 600);
await page.mouse.down();
await page.mouse.move(370, 600, { steps: 6 });
await page.mouse.up();
await sleep(500);
console.log('after', await page.evaluate(() => ({
  cls: document.querySelector('.moreband').className,
  transform: getComputedStyle(document.querySelector('.moreband__panel')).transform,
})));
await browser.close();
