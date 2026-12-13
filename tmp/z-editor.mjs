/** Runde Z: Aufgaben-Editor (1/3/5) und Haus erneut prüfen. */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-z';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});

async function login(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (const d of '28660') {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(120);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2200);
}

const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e.message).slice(0, 200)));
await login(page);

await page.goto(BASE + '/verwaltung', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.manage__actions', { timeout: 20000 });
await sleep(600);
// Bearbeiten der ersten Aufgabe: Punkte-Knöpfe prüfen.
const edit = page.getByRole('button', { name: /bearbeiten/i }).first();
if (await edit.count()) {
  await edit.click();
  await sleep(500);
}
const editor = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  return {
    buttons: [...document.querySelectorAll('.manage__point')].map((el) => ({
      text: el.innerText.replace(/\n/g, ' '),
      h: Math.round(el.getBoundingClientRect().height),
      on: el.classList.contains('is-on'),
      pressed: el.getAttribute('aria-pressed'),
    })),
    suggest: q('.manage__suggest')?.textContent.trim(),
    last: q('.manage__last')?.textContent.trim(),
    title: q('.manage__form-title')?.textContent.trim(),
    lastText: [...document.querySelectorAll('.manage__task, .manage__item, li')]
      .map((el) => el.textContent)
      .filter((t) => t.includes('zuletzt'))
      .slice(0, 2),
  };
});
console.log('EDITOR', JSON.stringify(editor, null, 1));
const box = await page.evaluate(() => {
  const el = document.querySelector('.manage__points');
  if (!el) return null;
  el.scrollIntoView({ block: 'center' });
  const b = el.getBoundingClientRect();
  return { y: Math.round(b.y), h: Math.round(b.height) };
});
await sleep(400);
await page.screenshot({ path: `${OUT}/390-editor.png` });
console.log('POINTSBOX', JSON.stringify(box));

await page.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.haus', { timeout: 20000 });
await sleep(700);
const haus = await page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const list = q('.haus__list');
  return {
    scrollH: document.documentElement.scrollHeight,
    viewportH: window.innerHeight,
    truth: q('.haus__truthline')?.textContent.trim(),
    bars: [...document.querySelectorAll('.haus__bar')].map((el) => Math.round(el.getBoundingClientRect().height)),
    barsX: [...document.querySelectorAll('.haus__bar')].map((el) => Math.round(el.getBoundingClientRect().x)),
    action: q('.detail__actions')?.textContent.trim() ?? null,
    list: { client: list.clientHeight, scroll: list.scrollHeight },
    rows: document.querySelectorAll('.hausrow').length,
  };
});
console.log('HAUS', JSON.stringify(haus, null, 1));
await page.screenshot({ path: `${OUT}/390-haus-final.png` });

await browser.close();
