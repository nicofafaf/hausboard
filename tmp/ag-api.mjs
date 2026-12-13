import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(110); }
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2000);
console.log(JSON.stringify(await page.evaluate(async () => {
  const a = await fetch('/api/tv/haushalt', { cache: 'no-store' });
  const bodyA = await a.text();
  const b = await fetch('/api/tv/haushalt', { cache: 'no-store', headers: { 'If-None-Match': a.headers.get('etag') ?? '' } });
  return {
    statusA: a.status,
    bytes: bodyA.length,
    etag: a.headers.get('etag'),
    keys: Object.keys(JSON.parse(bodyA)),
    statusB: b.status,
    stampA: JSON.parse(bodyA).stamp,
  };
})));
await browser.close();
