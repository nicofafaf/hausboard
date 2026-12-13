import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus', { timeout: 20000 });
await sleep(700);
const info = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const fills = [...document.querySelectorAll('.haus__fairbar span')];
  return {
    truth: q('.haus__truthline')?.textContent.trim(),
    rows: [...document.querySelectorAll('.haus__fairrow')].map((el) => el.textContent.trim()),
    fills: fills.map((el) => ({ w: Math.round(el.getBoundingClientRect().width), bg: getComputedStyle(el).backgroundColor, full: el.classList.contains('is-full') })),
    bars: [...document.querySelectorAll('.haus__bar')].map((el) => getComputedStyle(el).backgroundColor),
    zeroTitle: q('.haus__zerotitle')?.textContent.trim(),
    zeroRows: document.querySelectorAll('.haus__zero .hausrow').length,
    rowsWithoutPoints: [...document.querySelectorAll('.haus__rows .hausrow')].filter((el) => !el.textContent.includes('Punkte')).length,
    list: (() => { const l = q('.haus__list'); return l ? { client: l.clientHeight, scroll: l.scrollHeight } : null; })(),
    scrollH: document.documentElement.scrollHeight,
  };
});
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: 'screenshots/runde-aa/390-haus-messing.png' });
await browser.close();
