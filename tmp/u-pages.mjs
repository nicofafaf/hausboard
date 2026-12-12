import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-u';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
for (const [name, path] of [
  ['essen', '/essen'],
  ['haus', '/haus'],
  ['spiele', '/bereich/spiele'],
  ['woche', '/woche'],
  ['muell', '/muell'],
  ['einkauf', '/einkauf'],
]) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await page.screenshot({ path: `${OUT}/390-${name}.png` });
  const info = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { y: Math.round(b.y), h: Math.round(b.height), w: Math.round(b.width) };
    };
    return {
      action: r('.pageaction'),
      actionChild: r('.pageaction > *'),
      nav: r('.bottomnav'),
      main: r('.detail__main'),
      stage: r('.stage'),
      scroll: document.documentElement.scrollHeight > window.innerHeight + 1,
    };
  });
  console.log(name, JSON.stringify(info));
}
await browser.close();
