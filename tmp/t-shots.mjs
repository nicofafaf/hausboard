/** Runde T: Folie am Handy und am TV belegen. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-t';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
page.on('pageerror', (error) => console.log('pageerror', String(error.message).slice(0, 160)));
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1800);
await page.screenshot({ path: `${OUT}/390-bibliothek.png` });
const code = await page.locator('.packs__tv strong').first().innerText();
console.log('code', code);

const pack = page.locator('.pack');
await pack.screenshot({ path: `${OUT}/390-pack-zu.png` });
console.log('pack', JSON.stringify(await pack.boundingBox()));

const tv = await context.newPage();
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await tv.screenshot({ path: `${OUT}/tv-1280-zu.png` });
const tvInfo = async (label) => {
  const data = await tv.evaluate(() => {
    const q = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { px: parseFloat(getComputedStyle(el).fontSize), y: Math.round(r.y), h: Math.round(r.height) };
    };
    return {
      title: q('.packtv__title'),
      percent: q('.packtv__percent'),
      foil: q('.packtv__foil'),
      scroll: document.documentElement.scrollHeight > window.innerHeight + 1,
      docH: document.documentElement.scrollHeight,
      vh: window.innerHeight,
    };
  });
  console.log(label, JSON.stringify(data));
};
const svgText = async () =>
  tv.evaluate(() => {
    const svg = document.querySelector('.packtv__foil svg');
    if (!svg) return null;
    const box = svg.getBoundingClientRect();
    const scale = box.width / 300;
    return Array.from(svg.querySelectorAll('text')).map((node) => ({
      text: (node.textContent ?? '').trim().slice(0, 20),
      units: Number(node.getAttribute('font-size')),
      px: Math.round(Number(node.getAttribute('font-size')) * scale * 10) / 10,
    }));
  });
await tvInfo('tv 1280 zu');
console.log('tv texte', JSON.stringify(await svgText()));

const box = await pack.boundingBox();
const sx = box.x + box.width / 2;
const sy = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
await page.mouse.move(sx, sy);
await page.mouse.down();
for (let i = 1; i <= 12; i += 1) {
  await page.mouse.move(sx, sy + (travel * 0.5 * i) / 12, { steps: 2 });
  await sleep(45);
}
await sleep(400);
await pack.screenshot({ path: `${OUT}/390-pack-riss50.png` });
await page.screenshot({ path: `${OUT}/390-riss50.png` });
await tv.screenshot({ path: `${OUT}/tv-1280-riss50.png` });
await tvInfo('tv 1280 riss50');
await tv.setViewportSize({ width: 1920, height: 1080 });
await sleep(700);
await tv.screenshot({ path: `${OUT}/tv-1920-riss50.png` });
await tvInfo('tv 1920 riss50');
await tv.setViewportSize({ width: 1280, height: 720 });
await sleep(400);
console.log('hint', await page.locator('.packs__hint').innerText());

await page.mouse.move(sx, sy + travel, { steps: 12 });
await page.mouse.up();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await sleep(900);
await pack.screenshot({ path: `${OUT}/390-pack-offen.png` });
await page.screenshot({ path: `${OUT}/390-offen.png` });
await tv.screenshot({ path: `${OUT}/tv-1280-offen.png` });

await browser.close();
