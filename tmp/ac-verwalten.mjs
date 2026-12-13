/** Runde AC: /verwalten auf dem Handy ansehen und messen. */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-ac';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  env: { ...process.env, LD_LIBRARY_PATH: '/tmp/playlibs/lib', FONTCONFIG_PATH: '/tmp/spfonts' },
});
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await context.newPage();

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
for (const d of '28660') {
  await page.getByRole('button', { name: `Ziffer ${d}`, exact: true }).first().click();
  await sleep(110);
}
await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
await sleep(2200);

await page.goto(BASE + '/verwalten', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.vw', { timeout: 20000 });
await sleep(600);

const measure = () =>
  page.evaluate(() => {
    const heights = (sel) =>
      Array.from(document.querySelectorAll(sel)).map((el) => Math.round(el.getBoundingClientRect().height));
    const track = document.querySelector('.vw__track');
    const main = document.querySelector('.detail__main');
    return {
      viewportH: innerHeight,
      pageScrollH: document.documentElement.scrollHeight,
      bodyOverflow: getComputedStyle(document.body).overflowY,
      mainScroll: main ? { h: main.clientHeight, scrollH: main.scrollHeight } : null,
      vw: heights('.vw'),
      head: heights('.vw__head'),
      body: heights('.vw__body'),
      primary: heights('.vw__head .vwbtn--primary'),
      rows: heights('.vwrow'),
      aufgabeBtn: heights('.manage__actions .btn:first-child'),
      dot: document.querySelectorAll('.vw__dot').length,
      index: track ? Math.round(track.scrollLeft / (track.clientWidth || 1)) : -1,
    };
  });

const block = async (i, name) => {
  await page.locator('.vw__track').evaluate((el, n) => {
    el.scrollTo({ left: el.clientWidth * n, behavior: 'instant' });
  }, i);
  await sleep(450);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  return measure();
};

const m0 = await block(0, '390-block-personen');
console.log('MESS 0', JSON.stringify(m0));
const names = await page.evaluate(() =>
  Array.from(document.querySelectorAll('.vw__block[aria-label="Personen"] .vwrow')).map((row) =>
    row.textContent.replace(/\s+/g, ' ').trim(),
  ),
);
console.log('PERSONEN', JSON.stringify(names));

// Blatt einer Person: Name, Rolle, Foto, Löschen mit Bestätigung.
await page.locator('.vw__block[aria-label="Personen"] .vwrow').first().click();
await page.waitForSelector('.vwsheet', { timeout: 10000 });
await sleep(350);
await page.screenshot({ path: `${OUT}/390-personen-blatt.png` });
const sheet = await page.evaluate(() => {
  const panel = document.querySelector('.vwsheet__panel');
  const body = document.querySelector('.vwsheet__body');
  const btns = Array.from(document.querySelectorAll('.vwsheet .vwbtn')).map((b) => ({
    text: b.textContent.trim(),
    h: Math.round(b.getBoundingClientRect().height),
    w: Math.round(b.getBoundingClientRect().width),
  }));
  const inputs = Array.from(document.querySelectorAll('.vwsheet input, .vwsheet select')).map((el) => ({
    tag: el.tagName,
    h: Math.round(el.getBoundingClientRect().height),
  }));
  return {
    panelH: panel ? Math.round(panel.getBoundingClientRect().height) : null,
    bodyScroll: body ? { h: body.clientHeight, scrollH: body.scrollHeight } : null,
    btns,
    inputs,
    title: document.querySelector('.vwsheet__title')?.textContent,
  };
});
console.log('BLATT', JSON.stringify(sheet));
await page.getByRole('button', { name: 'Löschen', exact: true }).click();
await sleep(250);
const confirm = await page.evaluate(() => ({
  shown: Boolean(document.querySelector('.vwsheet__confirm')),
  text: document.querySelector('.vwsheet__confirm')?.textContent.replace(/\s+/g, ' ').trim(),
  buttons: Array.from(document.querySelectorAll('.vwsheet__confirm .vwbtn')).map((b) => ({
    text: b.textContent.trim(),
    h: Math.round(b.getBoundingClientRect().height),
  })),
}));
console.log('BESTAETIGUNG', JSON.stringify(confirm));
await page.screenshot({ path: `${OUT}/390-personen-loeschen.png` });
await page.getByRole('button', { name: 'Abbrechen', exact: true }).click();
await page.locator('.vwsheet__close').click();
await sleep(300);

// Räume: Küche hat Aufgaben, darum gesperrt.
const m1 = await block(1, '390-block-raeume');
console.log('MESS 1', JSON.stringify(m1));
await page.locator('.vw__block[aria-label="Räume"] .vwrow', { hasText: 'Küche' }).first().click();
await page.waitForSelector('.vwsheet', { timeout: 10000 });
await sleep(300);
const roomBlocked = await page.evaluate(() => ({
  title: document.querySelector('.vwsheet__title')?.textContent,
  note: document.querySelector('.vwsheet__note')?.textContent,
  hasDelete: Array.from(document.querySelectorAll('.vwsheet .vwbtn')).some((b) =>
    b.textContent.includes('Raum löschen'),
  ),
}));
console.log('RAUM_GESPERRT', JSON.stringify(roomBlocked));
await page.screenshot({ path: `${OUT}/390-raum-gesperrt.png` });
await page.locator('.vwsheet__close').click();
await sleep(300);

// Aufgaben: anlegen über die eingehängte Verwaltung.
const m2 = await block(2, '390-block-aufgaben');
console.log('MESS 2', JSON.stringify(m2));
await page.getByRole('button', { name: '+ Aufgabe', exact: true }).click();
await sleep(300);
await page.locator('#task-title').fill('Test Runde AC');
await page.screenshot({ path: `${OUT}/390-aufgabe-formular.png` });
await page.getByRole('button', { name: 'Anlegen', exact: true }).click();
await page.waitForSelector('.admin__notice', { timeout: 15000 });
await sleep(400);
const created = await page.evaluate(() => ({
  notice: document.querySelector('.admin__notice__text, .admin__notice')?.textContent.replace(/\s+/g, ' ').trim(),
  hasRow: document.body.textContent.includes('Test Runde AC'),
}));
console.log('AUFGABE', JSON.stringify(created));
await page.screenshot({ path: `${OUT}/390-aufgabe-angelegt.png` });

// Zugang: Satz und Erklärung, keine Codes.
const m3 = await block(3, '390-block-zugang');
console.log('MESS 3', JSON.stringify(m3));
const access = await page.evaluate(() => ({
  sentence: document.querySelector('.vw__sentence')?.textContent,
  count: document.querySelector('.vw__count')?.textContent,
}));
console.log('ZUGANG', JSON.stringify(access));
await page.getByRole('button', { name: 'Code ändern', exact: true }).click();
await sleep(300);
await page.screenshot({ path: `${OUT}/390-zugang-erklaert.png` });
console.log(
  'ZUGANG_ERKLAERT',
  await page.evaluate(() => document.querySelector('.vw__access')?.textContent.replace(/\s+/g, ' ').trim()),
);

await browser.close();
