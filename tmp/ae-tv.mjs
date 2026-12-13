/** Runde AE: TV-Bühne haushalt, Personenspalte leuchtet 200 ms auf. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ae';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage();

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(110);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);

const setStage = (stage) =>
  page.evaluate(async (s) => {
    const res = await fetch('/api/tv/buehne', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stage: s }),
    });
    return res.status;
  }, stage);

console.log('SET_HAUSHALT', await setStage('haushalt'));
await page.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.tvb', { timeout: 20000 });
await sleep(900);
const tv = await page.evaluate(async () => {
  const el = document.querySelector('.tvh__person');
  if (!el) return { stage: document.querySelector('.tvb')?.getAttribute('data-stage'), anims: null };
  el.classList.add('is-bump');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return {
    stage: document.querySelector('.tvb')?.getAttribute('data-stage'),
    people: document.querySelectorAll('.tvh__person').length,
    anims: el.getAnimations().map((a) => ({
      name: a.animationName,
      duration: Math.round(Number(a.effect?.getTiming().duration ?? 0)),
    })),
  };
});
console.log('TV', JSON.stringify(tv));
await page.screenshot({ path: `${OUT}/1920-tv-bump.png` });
await page.evaluate(() => document.querySelector('.tvh__person')?.classList.remove('is-bump'));
await sleep(300);
await page.screenshot({ path: `${OUT}/1920-tv-haushalt.png` });

console.log('SET_ZURUECK', await setStage('heute'));
await browser.close();
