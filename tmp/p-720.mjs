import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-p';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { base: BASE, at: new Date().toISOString() };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(110);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2500);
console.log('login', page.url());

async function messen(name, url, shot) {
  await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded' });
  await sleep(1800);
  const werte = await page.evaluate(() => {
    const main = document.querySelector('main');
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docW: document.documentElement.scrollWidth,
      docH: document.documentElement.scrollHeight,
      bodyW: document.body.scrollWidth,
      bodyH: document.body.scrollHeight,
      mainH: main ? main.clientHeight : null,
      mainSH: main ? main.scrollHeight : null,
      horizontal: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await page.screenshot({ path: `${OUT}/${shot}` });
  report[name] = { ...werte, screenshot: `${OUT}/${shot}` };
  console.log(name, werte);
}

await messen('pool', '/bereich/spiele/einzelspiel', 'pool-1280x720.png');
await messen('sofort', '/familieparty/spiel/sofort', 'sofort-1280x720.png');

fs.writeFileSync('/tmp/p-720.json', JSON.stringify(report, null, 2));
await browser.close();
console.log(JSON.stringify(report, null, 2));
