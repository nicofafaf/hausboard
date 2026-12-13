/** Aufdeck-Taktung, Karte 7, Duplikat-Fall und TV-Ansicht. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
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
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(120);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);
await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const code = await page.locator('.packs__tv strong').first().innerText();
console.log('tv code', code);

const tv = await context.newPage();
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
await sleep(1200);

await page.getByRole('button', { name: /aufreißen/ }).click();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await page.evaluate(() => {
  window.__takt = [];
  const start = performance.now();
  const read = () => {
    const title = document.querySelector('.reveal__title')?.textContent ?? null;
    const last = window.__takt.at(-1);
    if (title && (!last || last.title !== title)) window.__takt.push({ title, at: Math.round(performance.now() - start) });
    requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
});
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(700);
await page.screenshot({ path: `${OUT}/390-karte1.png` });
await sleep(5200);
await page.screenshot({ path: `${OUT}/390-karte7.png` });
await tv.screenshot({ path: `${OUT}/tv-karte.png` });
const tvInfo = await tv.evaluate(() => {
  const q = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { px: parseFloat(getComputedStyle(el).fontSize), y: Math.round(r.y), h: Math.round(r.height), text: (el.textContent ?? '').trim().slice(0, 30) };
  };
  return {
    title: q('.packtv__title'),
    tier: q('.packtv__drawtier'),
    name: q('.packtv__drawname'),
    stage: q('.packtv__drawstage'),
    flag: q('.packtv__drawflag'),
    card: q('.packtv__drawcard'),
    scroll: document.documentElement.scrollHeight > window.innerHeight + 1,
  };
});
console.log('tv', JSON.stringify(tvInfo));
await sleep(4000);
const takt = await page.evaluate(() => window.__takt);
console.log('taktung', JSON.stringify(takt));
console.log('abstände', JSON.stringify(takt.slice(1).map((row, i) => row.at - takt[i].at)));
await page.screenshot({ path: `${OUT}/390-fertig.png` });
console.log('summary', (await page.locator('.reveal__summary').innerText().catch(() => '?')).replace(/\n/g, ' | '));

// Zweites Pack derselben Stufe: alle sieben sind Duplikate.
await page.getByRole('button', { name: 'Noch ein Pack' }).click();
await sleep(1200);
await page.getByRole('button', { name: /aufreißen/ }).click();
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
await sleep(700);
await page.screenshot({ path: `${OUT}/390-duplikat-karte.png` });
console.log('duplikat karte', (await page.locator('.drawcard').first().innerText()).replace(/\n/g, ' | '));
await sleep(9000);
console.log('duplikat summary', (await page.locator('.reveal__summary').innerText().catch(() => '?')).replace(/\n/g, ' | '));
await page.screenshot({ path: `${OUT}/390-duplikat-fertig.png` });

await page.goto(`${BASE}/packs/sammlung`, { waitUntil: 'domcontentloaded' });
await sleep(1500);
const mehrfach = await page.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('.samsheet__meta')).map((n) => n.textContent.trim());
  return rows.filter((t) => /× gezogen/.test(t));
});
console.log('mehrfach gezogen', JSON.stringify(mehrfach.slice(0, 5)));
await page.screenshot({ path: `${OUT}/390-sammlung-duplikat.png` });
await browser.close();
