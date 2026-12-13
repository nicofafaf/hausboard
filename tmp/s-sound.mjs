/** Rissgeräusch messen: RMS bei 10/45/90 Prozent, Loslassen, Schnapp, Vibration. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.addInitScript(() => {
  window.__vib = [];
  navigator.vibrate = (ms) => {
    window.__vib.push(ms);
    return true;
  };
});
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1500);

const rms = () => page.evaluate(() => window.__fpKlangState?.() ?? null);
const sample = async (ms) => {
  const rows = [];
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const value = await rms();
    if (value) rows.push(value.rms);
    await sleep(25);
  }
  return { max: Math.max(0, ...rows), last: rows.at(-1) ?? 0, n: rows.length };
};

const box = await page.locator('.pack').boundingBox();
const startX = box.x + box.width / 2;
const startY = box.y + box.height * 0.1;
const travel = Math.max(200, Math.round(box.height * 0.5));
const dragTo = async (share, steps = 10) => {
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(startX, startY + (travel * share * i) / steps, { steps: 2 });
    await sleep(40);
  }
};

await page.mouse.move(startX, startY);
await page.mouse.down();
await dragTo(0.1, 4);
const at10 = await sample(220);
await dragTo(0.45, 8);
const at45 = await sample(220);
await dragTo(0.9, 10);
const at90 = await sample(220);
console.log('rms 10', JSON.stringify(at10));
console.log('rms 45', JSON.stringify(at45));
console.log('rms 90', JSON.stringify(at90));

// Vor 55 Prozent loslassen: Ton muss zurückgehen.
await page.mouse.move(startX, startY + travel * 0.35, { steps: 6 });
await sleep(120);
const beforeRelease = await sample(160);
await page.mouse.up();
await sleep(260);
const afterRelease = await sample(300);
console.log('vor loslassen', JSON.stringify(beforeRelease));
console.log('nach loslassen', JSON.stringify(afterRelease));
console.log('phase nach loslassen', await page.locator('.pack').getAttribute('data-phase'));

// Bis über 55 Prozent: Schnapp, Vibration, Ton.
await page.mouse.move(startX, startY);
await page.mouse.down();
await dragTo(0.62, 12);
const atSnap = await sample(200);
console.log('rms schnapp', JSON.stringify(atSnap));
console.log('vibration', JSON.stringify(await page.evaluate(() => window.__vib)));
await page.mouse.up();
await sleep(400);
console.log('vibration nach loslassen', JSON.stringify(await page.evaluate(() => window.__vib)));
console.log('phase', await page.locator('.pack').getAttribute('data-phase'));

// Aufdeck-Taktung messen.
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await page.evaluate(() => {
  window.__reveal = [];
  const start = performance.now();
  const read = () => {
    const name = document.querySelector('.drawcard__name')?.textContent ?? null;
    const last = window.__reveal.at(-1);
    if (name && (!last || last.name !== name)) window.__reveal.push({ name, at: Math.round(performance.now() - start) });
    requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
});
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(11000);
const reveal = await page.evaluate(() => window.__reveal);
console.log('taktung', JSON.stringify(reveal));
const gaps = reveal.slice(1).map((row, i) => row.at - reveal[i].at);
console.log('abstände', JSON.stringify(gaps));
console.log('summary da', await page.locator('.reveal__summary').count());
await page.screenshot({ path: 'screenshots/runde-s/390-fertig.png' });
await browser.close();
