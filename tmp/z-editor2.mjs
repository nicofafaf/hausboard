import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-z';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'], env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' } });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') { await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click(); await sleep(120); }
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(BASE + '/verwaltung', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.manage__actions', { timeout: 20000 });
await sleep(500);
await page.getByRole('button', { name: '+ Aufgabe', exact: true }).click();
await sleep(400);
await page.fill('#task-title', 'Küche grundreinigen');
await sleep(300);
const info = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  return {
    suggest: q('.manage__suggest')?.textContent.trim(),
    buttons: [...document.querySelectorAll('.manage__point')].map((el) => ({ t: el.innerText.replace(/\n/g, ' '), h: Math.round(el.getBoundingClientRect().height), on: el.classList.contains('is-on'), pressed: el.getAttribute('aria-pressed') })),
  };
});
console.log(JSON.stringify(info, null, 1));
await page.evaluate(() => document.querySelector('.manage__points').scrollIntoView({ block: 'center' }));
await sleep(400);
await page.screenshot({ path: `${OUT}/390-editor.png` });
await page.getByRole('button', { name: /^1 Kleinigkeit/ }).click();
await page.fill('#task-title', 'Müll rausbringen');
await sleep(300);
const info2 = await page.evaluate(() => ({ suggest: document.querySelector('.manage__suggest')?.textContent.trim(), on: [...document.querySelectorAll('.manage__point.is-on')].map((e) => e.innerText.replace(/\n/g, ' ')) }));
console.log(JSON.stringify(info2));
await page.screenshot({ path: `${OUT}/390-editor-klein.png` });
await browser.close();
