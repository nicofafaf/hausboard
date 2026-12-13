/** Zweiter Aufruf von /packs nach einem fertigen Pack: wieder geschlossen? */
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
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);

const state = async (label) => {
  const data = await page.evaluate(() => {
    const pack = document.querySelector('.pack');
    const button = Array.from(document.querySelectorAll('button')).find((node) =>
      (node.textContent ?? '').trim().startsWith('Aufreißen'),
    );
    return {
      phase: pack?.getAttribute('data-phase') ?? null,
      progress: pack ? getComputedStyle(pack).getPropertyValue('--p').trim() : null,
      hint: document.querySelector('.packs__hint')?.textContent?.trim() ?? null,
      button: button ? { text: button.textContent.trim(), disabled: button.disabled } : null,
      result: Boolean(document.querySelector('.reveal')),
      cards: document.querySelectorAll('.minicard').length,
    };
  });
  console.log(label, JSON.stringify(data));
  return data;
};

await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await state('start');

await page.getByRole('button', { name: /aufreißen/ }).click();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(500);
for (let i = 0; i < 8; i += 1) {
  const next = page.getByRole('button', { name: 'Karte aufdecken' });
  if (!(await next.count())) break;
  await next.click();
  await sleep(220);
}
await sleep(400);
await state('fertig');

// Weg und zurück.
await page.goto(`${BASE}/essen`, { waitUntil: 'domcontentloaded' });
await sleep(900);
await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1600);
await state('zurueck');

// Und noch einmal über den Einstieg in der Navigation.
await page.getByRole('link', { name: 'Packs', exact: true }).first().click();
await sleep(1600);
await state('nav');

await browser.close();
