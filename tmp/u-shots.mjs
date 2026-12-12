/** Runde U: Startbild, Leiste und „Mehr"-Band messen und belegen. */
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-u';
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

async function measure(page, label) {
  const data = await page.evaluate(() => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
    };
    const nav = document.querySelector('.bottomnav');
    const targets = nav
      ? [...nav.querySelectorAll('a,button')].map((el) => ({ label: el.textContent.trim(), ...rect(el) }))
      : [];
    const tiles = [...document.querySelectorAll('.start__tile')].map((el) => ({
      label: el.textContent.trim().replace(/\s+/g, ' '),
      ...rect(el),
    }));
    const start = document.querySelector('.start');
    const main = document.querySelector('.detail__main');
    return {
      viewport: [window.innerWidth, window.innerHeight],
      nav: nav ? rect(nav) : null,
      targets,
      minTarget: targets.length ? Math.min(...targets.map((t) => Math.min(t.w, t.h))) : null,
      tiles,
      start: start ? { ...rect(start), scroll: start.scrollHeight > start.clientHeight + 1 } : null,
      pageScroll: document.documentElement.scrollHeight > window.innerHeight + 1,
      docH: document.documentElement.scrollHeight,
      main: main ? { client: main.clientHeight, scroll: main.scrollHeight } : null,
      back: document.querySelector('.detail__back')?.textContent.trim() ?? null,
      action: document.querySelector('.pageaction')?.textContent.trim() ?? null,
    };
  });
  console.log(label, JSON.stringify(data));
  return data;
}

// 390 x 844
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('pageerror', String(error.message).slice(0, 160)));
  await login(page);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await page.screenshot({ path: `${OUT}/390-start.png` });
  await measure(page, '390 start');

  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await sleep(500);
  await page.screenshot({ path: `${OUT}/390-mehr.png` });
  const band = await page.evaluate(() => {
    const panel = document.querySelector('.moreband__panel');
    const items = [...document.querySelectorAll('.moreband__item')].map((el) => {
      const r = el.getBoundingClientRect();
      return { label: el.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) };
    });
    return { panel: panel ? Math.round(panel.getBoundingClientRect().width) : null, items };
  });
  console.log('390 band', JSON.stringify(band));

  // Tippen daneben schließt.
  await page.mouse.click(20, 300);
  await sleep(400);
  console.log('390 tap-beside open?', await page.locator('.moreband.is-open').count());

  // Wischen nach rechts schließt.
  await page.getByRole('button', { name: 'Mehr', exact: true }).click();
  await sleep(400);
  await page.mouse.move(200, 600);
  await page.mouse.down();
  await page.mouse.move(370, 600, { steps: 6 });
  await page.mouse.up();
  await sleep(400);
  console.log('390 swipe-right open?', await page.locator('.moreband.is-open').count());
  await context.close();
}

// 360 x 800 und 360 x 640
for (const [w, h] of [[360, 800], [360, 640]]) {
  const context = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await context.newPage();
  await login(page);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await page.screenshot({ path: `${OUT}/${w}-start.png` });
  await measure(page, `${w}x${h} start`);
  await context.close();
}

// 1280 x 720
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await login(page);
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await page.screenshot({ path: `${OUT}/1280-start.png` });
  await measure(page, '1280 start');
  await context.close();
}

// Alte Wege und Hauptseiten: Status, Zurück, ein Hauptknopf.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await login(page);
  for (const path of ['/heute', '/essen', '/haus', '/bereich/spiele', '/woche', '/verlauf', '/einkauf', '/muell', '/personen', '/verwaltung', '/meine', '/bestaetigen', '/tage', '/papierkorb', '/packs']) {
    const response = await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
    await sleep(500);
    const info = await page.evaluate(() => ({
      back: document.querySelector('.detail__back, .ess__back, .areapage__back')?.textContent.trim() ?? null,
      actions: document.querySelectorAll('.pageaction').length,
      nav: document.querySelectorAll('.bottomnav').length,
      targets: document.querySelectorAll('.bottomnav a, .bottomnav button').length,
    }));
    console.log(path, response?.status(), JSON.stringify(info));
  }
  await context.close();
}

await browser.close();
