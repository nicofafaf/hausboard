/**
 * Runde 3D: Messung mit Playwright.
 * Bildrate, Textgrößen, Tastengrößen, Ladezeit und Tipp-Reaktion am Handy und
 * am TV. Rohwerte nach screenshots/runde-3d/messwerte.json.
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:3012';
const OUT = 'screenshots/runde-3d';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
  executablePath: '/tmp/kk-browsers/chromium-1255/chrome-linux64/chrome',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
  env: {
    ...process.env,
    LD_LIBRARY_PATH:
      '/tmp/hb-c4-libs/usr/lib/x86_64-linux-gnu:/tmp/hb-c4-libs/usr/lib/x86_64-linux-gnu/x86_64-linux-gnu:/tmp/playlibs/lib',
    FONTCONFIG_FILE: '/tmp/hb-c4-fonts.conf',
  },
});

const errors = [];
async function login(page, code = '32458') {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ziffer 1', exact: true }).waitFor({ state: 'visible', timeout: 20000 });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    for (let i = 0; i < 5; i += 1) {
      await page.getByRole('button', { name: 'Letzte Ziffer löschen', exact: true }).first().click();
      await sleep(60);
    }
    for (let i = 0; i < code.length; i += 1) {
      await page.getByRole('button', { name: `Ziffer ${code[i]}`, exact: true }).first().click();
      await page.waitForFunction((n) => document.querySelector('.code__display')?.getAttribute('aria-label') === `${n} von 5 Ziffern`, i + 1, { timeout: 3000 }).catch(() => undefined);
      await sleep(160);
    }
    const label = await page.locator('.code__display').getAttribute('aria-label');
    if (label === '5 von 5 Ziffern') break;
  }
  await page.getByRole('button', { name: 'Code bestätigen', exact: true }).first().click();
  await page.waitForTimeout(2400);
}

const rafFps = (page, ms = 3000) =>
  page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        function tick(t) {
          frames += 1;
          if (t - start < duration) requestAnimationFrame(tick);
          else resolve({ frames, seconds: Number(((t - start) / 1000).toFixed(2)), fps: Number((frames / ((t - start) / 1000)).toFixed(1)) });
        }
        requestAnimationFrame(tick);
      }),
    ms,
  );

const glInfo = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return null;
    let gl = null;
    try {
      gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    } catch {
      gl = null;
    }
    if (!gl) return { canvas: true, gl: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      canvas: true,
      gl: true,
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      size: { cssW: Math.round(canvas.getBoundingClientRect().width), cssH: Math.round(canvas.getBoundingClientRect().height), w: canvas.width, h: canvas.height },
    };
  });

/** Sichtbare Textknoten mit ihrer kleinsten Schriftgröße. */
const textMetrics = (rootSel) =>
  rootSel;

const measureDom = (page, rootSel) =>
  page.evaluate((root) => {
    const scope = document.querySelector(root);
    if (!scope) return null;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    };
    const fonts = [];
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const value = node.textContent.trim();
      if (!value) continue;
      const el = node.parentElement;
      if (!el || !visible(el)) continue;
      const cs = getComputedStyle(el);
      fonts.push({ text: value.slice(0, 40), px: Math.round(parseFloat(cs.fontSize) * 10) / 10, tag: el.tagName.toLowerCase(), cls: el.className?.toString().slice(0, 40) ?? '' });
    }
    const targets = [...scope.querySelectorAll('button, a, [role="button"], input')]
      .filter(visible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) };
      });
    const smallestFont = [...fonts].sort((a, b) => a.px - b.px)[0] ?? null;
    const smallestTarget = [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null;
    return {
      fonts: { count: fonts.length, smallest: smallestFont, below28: fonts.filter((f) => f.px < 28).slice(0, 8) },
      targets: { count: targets.length, smallest: smallestTarget, below44: targets.filter((t) => Math.min(t.w, t.h) < 44) },
      scroll: {
        innerW: innerWidth,
        innerH: innerHeight,
        docScrollW: document.documentElement.scrollWidth,
        docScrollH: document.documentElement.scrollHeight,
        bodyScrollH: document.body.scrollHeight,
      },
      clipped: [...scope.querySelectorAll('*')]
        .filter((el) => visible(el) && el.scrollHeight - el.clientHeight > 2 && getComputedStyle(el).overflowY !== 'visible')
        .map((el) => ({ cls: el.className?.toString().slice(0, 40), clientH: el.clientHeight, scrollH: el.scrollHeight }))
        .slice(0, 8),
    };
  }, rootSel);

const result = { base: BASE, startedAt: new Date().toISOString(), phone: {}, tv: {}, errors };

// ---------------------------------------------------------------- Handy
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const phone = await phoneCtx.newPage();
phone.on('pageerror', (e) => errors.push(`phone: ${e.message}`));
await login(phone);

await phone.goto(BASE + '/haus', { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('.haus__3dlink', { timeout: 20000 });
result.phone.hausLink = await phone.evaluate(() => {
  const el = document.querySelector('.haus__3dlink');
  const r = el.getBoundingClientRect();
  return { text: el.textContent.replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), href: el.getAttribute('href') };
});
await phone.screenshot({ path: `${OUT}/handy-haus-390x844.png` });

const navStart = Date.now();
await phone.locator('.haus__3dlink').click();
await phone.waitForSelector('.h3d', { timeout: 20000 });
const readyMs = Date.now() - navStart;
await phone.waitForSelector('.h3d__canvas canvas', { timeout: 20000 });
const canvasMs = Date.now() - navStart;
await phone.waitForTimeout(1400);

result.phone.load = { tapToPageMs: readyMs, tapToCanvasMs: canvasMs };

result.phone.egBeforeTv = await phone.evaluate(() => ({
  floor: document.querySelector('.h3d__floor.is-active')?.textContent.replace(/\s+/g, ' ').trim(),
  card: document.querySelector('.h3d__card')?.innerText.replace(/\n/g, ' | '),
  rooms: [...document.querySelectorAll('.h3d__list')][0]?.querySelectorAll('.h3d__row').length,
  devices: [...document.querySelectorAll('.h3d__list')][1] ? [...document.querySelectorAll('.h3d__list')][1].querySelectorAll('.h3d__row').length : 0,
  deviceLines: [...document.querySelectorAll('.h3d__row--device')].map((el) => el.innerText.replace(/\n/g, ' · ')),
}));

result.phone.dom = await measureDom(phone, '.stage--detail');
result.phone.gl = await glInfo(phone);
result.phone.fps = await rafFps(phone, 3000);
await phone.screenshot({ path: `${OUT}/handy-haus3d-eg-390x844.png` });

// Tippen auf die Ebene 1. OG: Zeit bis zur sichtbaren Reaktion.
result.phone.floorTapMs = await phone.evaluate(
  () =>
    new Promise((resolve) => {
      const btn = [...document.querySelectorAll('.h3d__floor')].find((b) => b.textContent.includes('1. OG'));
      const t0 = performance.now();
      const obs = new MutationObserver(() => {
        if ((document.querySelector('.h3d__title')?.textContent ?? '').includes('1. OG')) {
          obs.disconnect();
          resolve(Math.round((performance.now() - t0) * 10) / 10);
        }
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true });
      btn.click();
      setTimeout(() => {
        obs.disconnect();
        resolve(null);
      }, 3000);
    }),
);
await phone.waitForTimeout(900);
await phone.screenshot({ path: `${OUT}/handy-haus3d-1og-390x844.png` });

// Tippen auf einen Raum in der Liste.
result.phone.roomTapMs = await phone.evaluate(
  () =>
    new Promise((resolve) => {
      const btn = [...document.querySelectorAll('.h3d__row')].find((b) => b.textContent.includes('Schlafen'));
      if (!btn) return resolve(null);
      const t0 = performance.now();
      const obs = new MutationObserver(() => {
        if ((document.querySelector('.h3d__title')?.textContent ?? '').includes('Schlafzimmer')) {
          obs.disconnect();
          resolve(Math.round((performance.now() - t0) * 10) / 10);
        }
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true });
      btn.click();
      setTimeout(() => {
        obs.disconnect();
        resolve(null);
      }, 3000);
    }),
);
await phone.waitForTimeout(400);

// Zurück auf EG, Gerät wählen.
await phone.locator('.h3d__floor', { hasText: 'EG' }).first().click();
await phone.waitForTimeout(700);
result.phone.deviceTapMs = await phone.evaluate(
  () =>
    new Promise((resolve) => {
      const btn = [...document.querySelectorAll('.h3d__row--device')].find((b) => b.textContent.includes('Spülmaschine'));
      if (!btn) return resolve(null);
      const t0 = performance.now();
      const obs = new MutationObserver(() => {
        if ((document.querySelector('.h3d__title')?.textContent ?? '').includes('Spülmaschine')) {
          obs.disconnect();
          resolve(Math.round((performance.now() - t0) * 10) / 10);
        }
      });
      obs.observe(document.body, { subtree: true, childList: true, characterData: true });
      btn.click();
      setTimeout(() => {
        obs.disconnect();
        resolve(null);
      }, 3000);
    }),
);
await phone.waitForTimeout(500);
result.phone.deviceCard = await phone.evaluate(() => document.querySelector('.h3d__card')?.innerText.replace(/\n/g, ' | '));
await phone.screenshot({ path: `${OUT}/handy-haus3d-geraet-390x844.png` });

// Alle vier Ebenen erreichbar?
result.phone.floors = [];
for (const label of ['UG', 'EG', '1. OG', 'DG']) {
  await phone.locator('.h3d__floor', { hasText: label }).first().click();
  await phone.waitForTimeout(450);
  result.phone.floors.push(
    await phone.evaluate(() => ({
      active: document.querySelector('.h3d__floor.is-active')?.textContent.replace(/\s+/g, ' ').trim(),
      title: document.querySelector('.h3d__title')?.textContent,
      rooms: document.querySelectorAll('.h3d__list')[0]?.querySelectorAll('.h3d__row').length ?? 0,
      devices: document.querySelectorAll('.h3d__row--device').length,
    })),
  );
}

// ---------------------------------------------------------------- TV
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const tv = await tvCtx.newPage();
tv.on('pageerror', (e) => errors.push(`tv: ${e.message}`));
await tv.goto(BASE + '/tv', { waitUntil: 'domcontentloaded' });
const pairButton = tv.getByRole('button', { name: 'Dieses Gerät koppeln', exact: true });
await pairButton.waitFor({ state: 'visible', timeout: 20000 });
await pairButton.click();
await tv.waitForTimeout(2500);
result.tv.paired = await tv.evaluate(() => ({ url: location.pathname, hasTvRoot: Boolean(document.querySelector('.tv-root, .tvx-house')) }));

// Handy-Fernbedienung: „Haus 3D“ im TV-Bild wählen.
await phone.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('.home__tvopen', { timeout: 20000 });
await phone.locator('.home__tvopen').click();
await phone.waitForSelector('dialog.tvpanel[open]', { timeout: 5000 });
const panelButtons = await phone.evaluate(() => [...document.querySelectorAll('dialog.tvpanel[open] .start__tvbtn')].map((b) => b.textContent.trim()));
result.phone.remoteButtons = panelButtons;
const remoteStart = Date.now();
await phone.locator('dialog.tvpanel[open] .start__tvbtn', { hasText: /^Haus 3D$/ }).click();
await phone.waitForFunction(() => (document.querySelector('.tvpanel__status')?.textContent ?? '').includes('Haus 3D'), null, { timeout: 5000 });
result.phone.remoteSendMs = Date.now() - remoteStart;
result.phone.remoteStatus = await phone.evaluate(() => document.querySelector('.tvpanel__status')?.textContent);
await phone.screenshot({ path: `${OUT}/handy-fernbedienung-390x844.png` });

// TV liest den Zustand und zeigt die 3D-Ansicht.
const tvStart = Date.now();
await tv.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded' });
await tv.waitForSelector('.h3tv', { timeout: 20000 });
result.tv.loadMs = Date.now() - tvStart;
await tv.waitForSelector('.h3tv__canvas canvas', { timeout: 20000 });
result.tv.canvasMs = Date.now() - tvStart;
await tv.waitForTimeout(1500);

// TV-Status im Haus 3D: Der Fernseher läuft jetzt (Ping), also muss das Handy „TV läuft“ zeigen.
await phone.goto(BASE + '/haus/3d', { waitUntil: 'domcontentloaded' });
await phone.waitForSelector('.h3d', { timeout: 20000 });
await phone.waitForTimeout(900);
result.phone.egAfterTv = await phone.evaluate(() => ({
  card: document.querySelector('.h3d__card')?.innerText.replace(/\n/g, ' | '),
  deviceLines: [...document.querySelectorAll('.h3d__row--device')].map((el) => el.innerText.replace(/\n/g, ' · ')),
}));
// Handy schließen: die Bildrate am TV wird ohne zweite laufende 3D-Seite gemessen.
await phoneCtx.close();

result.tv.stage = await tv.evaluate(() => document.querySelector('.tvb')?.getAttribute('data-stage'));
result.tv.gl = await glInfo(tv);
result.tv.overview = await tv.evaluate(() => ({
  title: document.querySelector('.h3tv__title')?.textContent,
  summary: document.querySelector('.h3tv__summary')?.textContent,
  floors: [...document.querySelectorAll('.h3tv__floor')].map((b) => ({ text: b.textContent, active: b.classList.contains('is-active') })),
  rows: [...document.querySelectorAll('.h3tv__row')].map((el) => el.innerText.replace(/\n/g, ' | ')),
  foot: document.querySelector('.h3tv__foot')?.innerText.replace(/\n/g, ' | '),
}));
result.tv.dom1920 = await measureDom(tv, '.h3tv');
result.tv.fps = await rafFps(tv, 3000);
await tv.screenshot({ path: `${OUT}/tv-haus3d-eg-1920x1080.png` });

// Fernbedienung am TV: Rechts = nächste Ebene, Runter = Auswahl, OK = Detail, Zurück = schließen.
const keyReaction = (key) =>
  tv.evaluate(
    (code) =>
      new Promise((resolve) => {
        const snap = () =>
          [
            document.querySelector('.h3tv__title')?.textContent ?? '',
            document.querySelector('.h3tv__floor.is-active')?.textContent ?? '',
            document.querySelector('.h3tv__row.is-selected')?.innerText ?? '',
            document.querySelector('.h3tv__detail')?.innerText ?? '',
          ].join('|');
        const before = snap();
        const t0 = performance.now();
        const obs = new MutationObserver(() => {
          if (snap() !== before) {
            obs.disconnect();
            resolve({ ms: Math.round((performance.now() - t0) * 10) / 10, changed: true });
          }
        });
        obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: code, bubbles: true, cancelable: true }));
        setTimeout(() => {
          obs.disconnect();
          resolve({ ms: null, changed: false });
        }, 2500);
      }),
    key,
  );

result.tv.keys = {};
result.tv.keys.right = await keyReaction('ArrowRight');
await tv.waitForTimeout(500);
result.tv.afterRight = await tv.evaluate(() => ({ title: document.querySelector('.h3tv__title')?.textContent, floor: document.querySelector('.h3tv__floor.is-active')?.textContent }));
await tv.screenshot({ path: `${OUT}/tv-haus3d-1og-1920x1080.png` });

result.tv.keys.down = await keyReaction('ArrowDown');
await tv.waitForTimeout(250);
result.tv.afterDown = await tv.evaluate(() => document.querySelector('.h3tv__row.is-selected')?.innerText.replace(/\n/g, ' | '));
result.tv.keys.down2 = await keyReaction('ArrowDown');
await tv.waitForTimeout(250);
result.tv.afterDown2 = await tv.evaluate(() => document.querySelector('.h3tv__row.is-selected')?.innerText.replace(/\n/g, ' | '));
result.tv.keys.ok = await keyReaction('Enter');
await tv.waitForTimeout(500);
result.tv.detail = await tv.evaluate(() => ({
  open: Boolean(document.querySelector('.h3tv__detail')),
  text: document.querySelector('.h3tv__detail')?.innerText.replace(/\n/g, ' | '),
}));
await tv.screenshot({ path: `${OUT}/tv-haus3d-detail-1920x1080.png` });
result.tv.keys.back = await keyReaction('Backspace');
await tv.waitForTimeout(400);
result.tv.afterBack = await tv.evaluate(() => ({ detailOpen: Boolean(document.querySelector('.h3tv__detail')), overview: Boolean(document.querySelector('.h3tv__overview')) }));

// Links zurück auf EG für ein sauberes Bild bei 1280x720.
await keyReaction('ArrowLeft');
await tv.waitForTimeout(500);
await tv.setViewportSize({ width: 1280, height: 720 });
await tv.waitForTimeout(900);
result.tv.dom1280 = await measureDom(tv, '.h3tv');
result.tv.overview1280 = await tv.evaluate(() => ({ title: document.querySelector('.h3tv__title')?.textContent, rows: document.querySelectorAll('.h3tv__row').length }));
await tv.screenshot({ path: `${OUT}/tv-haus3d-eg-1280x720.png` });

result.finishedAt = new Date().toISOString();
fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
await browser.close();
