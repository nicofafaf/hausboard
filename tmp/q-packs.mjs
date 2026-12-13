import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = 'http://127.0.0.1:3008';
const OUT = 'screenshots/runde-q';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proof = { base: BASE, at: new Date().toISOString(), steps: {}, errors: [] };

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
    await sleep(130);
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await sleep(2200);
}

async function measure(page) {
  return page.evaluate(() => {
    const main = document.querySelector('.detail__main') ?? document.querySelector('main');
    const doc = document.documentElement;
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      docH: doc.scrollHeight,
      docW: doc.scrollWidth,
      mainClient: main ? main.clientHeight : null,
      mainScroll: main ? main.scrollHeight : null,
      scrolls: main ? main.scrollHeight > main.clientHeight + 2 : doc.scrollHeight > window.innerHeight + 2,
      horizontal: doc.scrollWidth > window.innerWidth + 1,
    };
  });
}

async function shot(page, tag, step, values, extra = {}) {
  const file = `${OUT}/${tag}-${step}.png`;
  await page.screenshot({ path: file });
  proof.steps[`${tag}-${step}`] = { ...values, ...extra, file };
  console.log(tag, step, JSON.stringify({ ...values, ...extra }));
}

/** Zieht den Riss von der Mitte der Lasche bis zum angegebenen Anteil. */
async function drag(page, share) {
  const box = await page.locator('.pack').boundingBox();
  if (!box) throw new Error('Pack nicht gefunden');
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height * 0.1;
  const travel = Math.max(200, Math.round(box.height * 0.5));
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  const steps = 12;
  for (let index = 1; index <= steps; index += 1) {
    await page.mouse.move(startX, startY + (travel * share * index) / steps, { steps: 2 });
    await sleep(45);
  }
}

for (const [tag, width, height] of [['390', 390, 844], ['360', 360, 800]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') proof.errors.push(`${tag}: ${message.text().slice(0, 160)}`);
  });
  page.on('pageerror', (error) => proof.errors.push(`${tag}: ${String(error.message).slice(0, 160)}`));
  await login(page);
  await page.goto(`${BASE}/packs`, { waitUntil: 'domcontentloaded' });
  await sleep(1800);
  await shot(page, tag, 'bibliothek', await measure(page));

  const code = await page
    .locator('.packs__tv strong')
    .first()
    .innerText()
    .catch(() => '');
  proof.code = code;
  console.log(tag, 'tv-code', code);

  // TV-Bühne dazu öffnen, solange der Riss noch zu ist.
  if (tag === '390' && /^\d{4}$/.test(code)) {
    const tv = await context.newPage();
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.goto(`${BASE}/packs/tv?code=${code}`, { waitUntil: 'domcontentloaded' });
    await sleep(1500);
    await tv.screenshot({ path: `${OUT}/tv-zu.png` });
    proof.tvFonts = await tv.evaluate(() => {
      const pick = (selector) => {
        const node = document.querySelector(selector);
        if (!node) return null;
        const style = getComputedStyle(node);
        return { px: parseFloat(style.fontSize), text: (node.textContent ?? '').trim().slice(0, 40) };
      };
      return {
        title: pick('.packtv__title'),
        kicker: pick('.packtv__kicker'),
        percent: pick('.packtv__percent'),
        serial: pick('.packtv__serial'),
        name: pick('.packtv__name'),
      };
    });
    console.log('tv fonts', JSON.stringify(proof.tvFonts));
    proof.tvOpen = true;
    globalThis.__tv = tv;
  }

  await drag(page, 0.5);
  await sleep(400);
  await shot(page, tag, 'riss50', await measure(page));
  if (globalThis.__tv) {
    await sleep(300);
    await globalThis.__tv.screenshot({ path: `${OUT}/tv-riss50.png` });
  }

  await drag(page, 1);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Sieben Karten ansehen' }).waitFor({ state: 'visible', timeout: 20000 });
  await sleep(600);
  await shot(page, tag, 'offen', await measure(page));
  if (globalThis.__tv) {
    await sleep(300);
    await globalThis.__tv.screenshot({ path: `${OUT}/tv-offen.png` });
  }

  await page.getByRole('button', { name: 'Sieben Karten ansehen' }).click();
  await sleep(600);
  await shot(page, tag, 'karte', await measure(page));

  const card = page.locator('.drawcard').first();
  if (await card.count()) {
    await card.click();
    await sleep(500);
  }
  for (let index = 0; index < 8; index += 1) {
    const next = page.getByRole('button', { name: 'Karte aufdecken' });
    if (!(await next.count())) break;
    await next.click();
    await sleep(320);
  }
  await sleep(500);
  await shot(page, tag, 'fertig', await measure(page));

  await page.goto(`${BASE}/packs/sammlung`, { waitUntil: 'domcontentloaded' });
  await sleep(1400);
  await shot(page, tag, 'sammlung', await measure(page));

  if (globalThis.__tv) {
    await globalThis.__tv.close();
    globalThis.__tv = null;
  }
  await context.close();
}

fs.writeFileSync('/tmp/q-proof.json', JSON.stringify(proof, null, 2));
await browser.close();
console.log('errors', proof.errors.length, proof.errors.slice(0, 5));
