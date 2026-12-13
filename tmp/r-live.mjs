/** Abnahme auf der Live-Seite: Login, Packs, Riss, Karten, Sammlung. */
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'https://hausnsu.de';
const OUT = 'screenshots/runde-r';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, at: new Date().toISOString(), steps: {}, errors: [] };

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('pageerror', (error) => proof.errors.push(String(error.message).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 25000 });
const codeValue = () => page.evaluate(() => document.querySelector('input[name="code"]')?.value ?? '');
for (let attempt = 0; attempt < 4; attempt += 1) {
  for (const d of '22012') {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(260);
  }
  if ((await codeValue()) === '22012') break;
  console.log('code erneut eingeben, stand', await codeValue());
  await page.getByRole('button', { name: 'Letzte Ziffer löschen', exact: true }).first().click();
  await sleep(300);
}
console.log('code im Feld', await codeValue());
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(3000);
console.log('nach login', page.url());
if (/fehler=/.test(page.url())) {
  console.log('LOGIN FEHLGESCHLAGEN', page.url());
  await page.screenshot({ path: `${OUT}/00-login-fehler.png` });
  await browser.close();
  process.exit(1);
}
console.log('fehler?', (await page.locator('body').innerText()).match(/gesperrt|falsch|Fehler[^\n]*/i)?.[0] ?? 'keiner');
await page.screenshot({ path: `${OUT}/00-nach-login.png` });

await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1800);
const library = await page.evaluate(() => {
  const cards = Array.from(document.querySelectorAll('.packcard')).map((node) => ({
    text: (node.textContent ?? '').replace(/\s+/g, ' ').trim(),
    label: node.getAttribute('aria-label'),
  }));
  return {
    title: document.querySelector('.packs__title')?.textContent ?? null,
    subtitle: document.querySelector('.appbar__sub, .detail__sub, header p')?.textContent ?? null,
    cards,
    tv: document.querySelector('.packs__tv strong')?.textContent ?? null,
    scrolls: (() => {
      const main = document.querySelector('.detail__main') ?? document.querySelector('main');
      return main ? main.scrollHeight > main.clientHeight + 2 : false;
    })(),
  };
});
console.log('bibliothek', JSON.stringify(library, null, 1));
await page.screenshot({ path: `${OUT}/01-packs.png` });

// Riss bis zum Schnapp ziehen.
const box = await page.locator('.pack').boundingBox();
const startX = box.x + box.width / 2;
const startY = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
await page.mouse.move(startX, startY);
await page.mouse.down();
for (let i = 1; i <= 14; i += 1) {
  await page.mouse.move(startX, startY + (travel * 0.62 * i) / 14, { steps: 2 });
  await sleep(40);
}
await sleep(300);
await page.screenshot({ path: `${OUT}/02-riss-schnapp.png` });
console.log('riss', await page.locator('.packs__hint').innerText());
await page.mouse.move(startX, startY + travel, { steps: 10 });
await page.mouse.up();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await sleep(500);
await page.screenshot({ path: `${OUT}/03-offen.png` });
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(600);
await page.screenshot({ path: `${OUT}/04-karte.png` });
console.log('karte', (await page.locator('.reveal__head').innerText().catch(() => '?')).replace(/\n/g, ' | '));
console.log('karte1', (await page.locator('.drawcard').first().innerText().catch(() => '?')).replace(/\n/g, ' | '));

const names = [];
for (let i = 0; i < 8; i += 1) {
  const next = page.getByRole('button', { name: 'Karte aufdecken' });
  if (!(await next.count())) break;
  const name = await page.locator('.drawcard__name').first().innerText().catch(() => '');
  if (name) names.push(name);
  await next.click();
  await sleep(260);
}
const grid = await page.locator('.reveal__grid .minicard strong').allInnerTexts().catch(() => []);
console.log('karten', JSON.stringify([...new Set([...names, ...grid])]));
console.log('summary', (await page.locator('.reveal__summary').innerText().catch(() => '?')).replace(/\n/g, ' | '));
await page.screenshot({ path: `${OUT}/05-fertig.png` });

await page.goto(`${BASE}/packs/sammlung`, { waitUntil: 'domcontentloaded' });
await sleep(1600);
const sammlung = await page.evaluate(() => ({
  filters: Array.from(document.querySelectorAll('.sammlung__filter')).map((node) => (node.textContent ?? '').trim()),
  meta: document.querySelector('.sammlung__meta, .sammlung p')?.textContent ?? null,
  rows: Array.from(document.querySelectorAll('.sammlung__row, .sammlung li')).slice(0, 6).map((node) => (node.textContent ?? '').replace(/\s+/g, ' ').trim()),
  count: document.querySelectorAll('.sammlung__row, .sammlung li').length,
}));
console.log('sammlung', JSON.stringify(sammlung, null, 1));
await page.screenshot({ path: `${OUT}/06-sammlung.png` });

fs.writeFileSync('/tmp/r-live.json', JSON.stringify({ proof, library, sammlung }, null, 2));
console.log('errors', proof.errors);
await browser.close();
