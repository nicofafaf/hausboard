/** Live: Handy reißt, TV spiegelt. Abstand Finger-Stand zu TV-Stand in ms. */
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-s';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await context.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 25000 });
const val = () => page.evaluate(() => document.querySelector('input[name="code"]')?.value ?? '');
const clear = async () => {
  for (let i = 0; i < 8; i += 1) {
    if (!(await val())) break;
    await page.getByRole('button', { name: 'Letzte Ziffer löschen', exact: true }).first().click();
    await sleep(200);
  }
};
for (let attempt = 0; attempt < 4; attempt += 1) {
  await clear();
  for (const d of (process.argv[3] ?? '28660')) {
    await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
    await sleep(260);
  }
  if ((await val()) === (process.argv[3] ?? '28660')) break;
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(3000);
console.log('login', page.url());
if (/fehler=/.test(page.url())) process.exit(1);

await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1800);
const code = await page.locator('.packs__tv strong').first().innerText();
console.log('code', code);

const tv = await context.newPage();
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
await tv.evaluate(() => {
  window.__tv = [];
  const read = () => {
    const text = document.querySelector('.packtv__percent')?.textContent ?? '';
    const percent = Number(text.replace(/[^0-9]/g, ''));
    const last = window.__tv.at(-1);
    if (Number.isFinite(percent) && (!last || last.percent !== percent)) {
      window.__tv.push({ percent, at: Date.now() });
    }
    requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
});

const box = await page.locator('.pack').boundingBox();
const startX = box.x + box.width / 2;
const startY = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
await page.evaluate(() => {
  window.__phone = [];
});
await page.mouse.move(startX, startY);
await page.mouse.down();
const steps = 24;
for (let i = 1; i <= steps; i += 1) {
  await page.mouse.move(startX, startY + (travel * 0.72 * i) / steps, { steps: 2 });
  await sleep(90);
  const info = await page.evaluate(() => {
    const hint = document.querySelector('.packs__hint')?.textContent ?? '';
    const percent = Number(hint.match(/Riss (\d+) Prozent/)?.[1] ?? 0);
    const at = Date.now();
    window.__phone.push({ percent, at });
    return { percent, at };
  });
  if (i === 14) {
    await page.screenshot({ path: `${OUT}/lat-390-riss.png` });
    await tv.screenshot({ path: `${OUT}/lat-tv-riss.png` });
    console.log('gleicher Moment', JSON.stringify(info));
  }
}
await sleep(600);
const phone = await page.evaluate(() => window.__phone);
const tvRows = await tv.evaluate(() => window.__tv);
await page.screenshot({ path: `${OUT}/lat-390-riss-ende.png` });
await tv.screenshot({ path: `${OUT}/lat-tv-riss-ende.png` });

const pairs = [];
for (const row of phone) {
  if (!row.percent) continue;
  const hit = tvRows.find((tvRow) => tvRow.percent >= row.percent);
  if (hit) pairs.push({ percent: row.percent, delta: hit.at - row.at });
}
const deltas = pairs.map((p) => p.delta).sort((a, b) => a - b);
const median = deltas.length ? deltas[Math.floor(deltas.length / 2)] : null;
console.log('phone', JSON.stringify(phone.slice(0, 6)));
console.log('tv', JSON.stringify(tvRows.slice(0, 6)));
console.log('paare', JSON.stringify(pairs.slice(0, 8)));
console.log('abstand ms', JSON.stringify({ min: deltas[0] ?? null, median, max: deltas.at(-1) ?? null, n: deltas.length }));

// Riss zu Ende ziehen, damit nichts offen bleibt.
await page.mouse.move(startX, startY + travel, { steps: 10 });
await page.mouse.up();
await sleep(1200);
fs.writeFileSync('/tmp/s-latency.json', JSON.stringify({ code, phone, tvRows, pairs, deltas }, null, 2));
await browser.close();
