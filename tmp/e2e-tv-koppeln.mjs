import fs from 'node:fs';
import { chromium } from '/workspace/chats/a22c8ecb003de5efe4e07d9a/node_modules/playwright/index.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';
const OUT = '/workspace/chats/a22c8ecb003de5efe4e07d9a/screenshots/runde-tv-neu';
fs.mkdirSync(OUT, { recursive: true });
const PIN1 = process.env.PIN1;
if (!PIN1) throw new Error('PIN1 missing');

const results = { checks: {}, measurements: {}, errors: [] };
function ok(name, detail = '') {
  results.checks[name] = detail || true;
  console.log('OK', name, detail);
}
function fail(name, detail) {
  results.errors.push({ name, detail });
  console.log('FAIL', name, detail);
}

async function measure(page) {
  return await page.evaluate(() => {
    const palette = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
    const isPalette = (c) => palette.some(([r, g, b]) => r === c.r && g === c.g && b === c.b);
    const parse = (s) => {
      const m = String(s).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      if (p.length < 3 || p.slice(0, 3).some((n) => Number.isNaN(n))) return null;
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const label = (el) => {
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      return el.tagName.toLowerCase() + cls;
    };
    const targets = [];
    for (const el of document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[tabindex="0"]')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (cs.pointerEvents === 'none') continue;
      targets.push({
        el: label(el),
        w: Math.round(r.width),
        h: Math.round(r.height),
        text: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
      });
    }
    const texts = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.replace(/\s+/g, ' ').trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.clip && cs.clip !== 'auto') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rr = range.getBoundingClientRect();
      if (rr.width < 1 || rr.height < 1) continue;
      texts.push({ el: label(el), text: t.slice(0, 50), font: parseFloat(cs.fontSize), color: cs.color });
    }
    const paletteViolations = [];
    const seen = new Set();
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      for (const prop of ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor']) {
        const raw = cs[prop];
        const c = parse(raw);
        if (!c || c.a === 0) continue;
        if (!isPalette(c)) {
          const key = `${prop}:${raw}:${label(el)}`;
          if (!seen.has(key) && paletteViolations.length < 30) {
            seen.add(key);
            paletteViolations.push({ el: label(el), prop, color: raw });
          }
        }
      }
    }
    const lum = (c) => {
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const over = (fg, bg) => {
      const a = fg.a;
      return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
    };
    const bgOf = (el) => {
      let base = { r: 11, g: 13, b: 16, a: 1 };
      const chain = [];
      for (let cur = el; cur; cur = cur.parentElement) {
        const c = parse(getComputedStyle(cur).backgroundColor);
        if (c && c.a > 0) chain.push(c);
        if (c && c.a >= 0.999) break;
      }
      for (let i = chain.length - 1; i >= 0; i--) base = over(chain[i], base);
      return base;
    };
    const contrastList = [];
    let minContrast = Infinity;
    const walker2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while ((node = walker2.nextNode())) {
      const t = node.textContent.replace(/\s+/g, ' ').trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || !visible(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rr = range.getBoundingClientRect();
      if (rr.width < 1 || rr.height < 1) continue;
      const cs = getComputedStyle(el);
      const fgc = parse(cs.color);
      if (!fgc) continue;
      const bg = bgOf(el);
      const fg = fgc.a < 1 ? over(fgc, bg) : fgc;
      const L1 = lum(fg);
      const L2 = lum(bg);
      const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      if (ratio < minContrast) minContrast = ratio;
      if (ratio < 4.5 && contrastList.length < 20) {
        contrastList.push({ el: label(el), text: t.slice(0, 40), font: parseFloat(cs.fontSize), color: cs.color, ratio: Math.round(ratio * 100) / 100 });
      }
    }
    const minTargetW = targets.length ? Math.min(...targets.map((t) => t.w)) : null;
    const minTargetH = targets.length ? Math.min(...targets.map((t) => t.h)) : null;
    const minFont = texts.length ? Math.min(...texts.map((t) => t.font)) : null;
    return {
      viewport: { w: innerWidth, h: innerHeight },
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      overflowY: document.documentElement.scrollHeight > innerHeight + 2,
      minTargetW,
      minTargetH,
      targetCount: targets.length,
      smallTargetsW: targets.filter((t) => t.w < 44).slice(0, 10),
      smallTargetsH: targets.filter((t) => t.h < 44).slice(0, 10),
      minFont,
      smallText: texts.filter((t) => t.font < 16).slice(0, 20),
      paletteViolations,
      minContrast: Math.round(minContrast * 100) / 100,
      contrastViolations: contrastList,
    };
  });
}

function checkMeasure(name, m, minFont, minTarget = 0) {
  if (m.overflowX) fail(`${name}-overflow-x`, 'waagrechtes Scrollen');
  else if (m.smallText.length) fail(`${name}-schrift`, JSON.stringify(m.smallText));
  else if (minTarget && m.targetCount && ((m.minTargetW ?? 0) < minTarget || (m.minTargetH ?? 0) < minTarget)) {
    fail(`${name}-ziele`, JSON.stringify({ w: m.minTargetW, h: m.minTargetH, smallW: m.smallTargetsW, smallH: m.smallTargetsH }));
  } else if (m.paletteViolations.length) fail(`${name}-palette`, JSON.stringify(m.paletteViolations));
  else if (m.contrastViolations.length) fail(`${name}-kontrast`, JSON.stringify(m.contrastViolations));
  else if (m.minFont !== null && m.minFont < minFont) fail(`${name}-textgroesse`, String(m.minFont));
  else ok(name, `Text ${m.minFont} px, Ziele ${m.minTargetW ?? '–'}×${m.minTargetH ?? '–'} px, Kontrast ${m.minContrast}:1, Palette 0 Verstöße`);
}

async function loginPin(page, pin) {
  for (const d of pin) {
    await page.locator(`.code__key[aria-label="Ziffer ${d}"]`).click();
  }
  await page.locator('.code__key--go').click();
}

const browser = await chromium.launch({ headless: true });
try {
  // ---------- TV: Koppeln öffnen ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvCtx.newPage();
  const tvErrors = [];
  tv.on('pageerror', (e) => tvErrors.push(String(e)));
  await tv.goto(`${BASE}/tv/koppeln`, { waitUntil: 'domcontentloaded' });
  await tv.waitForSelector('[data-tv-pair-code]', { timeout: 15000 });
  const code = (await tv.locator('[data-tv-pair-code]').innerText()).trim();
  if (!/^\d{5}$/.test(code)) fail('tv-code', code);
  else ok('tv-code', `${code.length} Ziffern`);
  const brand = (await tv.locator('[data-tv-pair-brand]').innerText()).trim();
  const hint = (await tv.locator('[data-tv-pair-hint]').innerText()).trim();
  const qrOk = await tv.locator('[data-tv-pair-qr]').evaluate((img) => img.complete && img.naturalWidth > 0);
  const title = (await tv.locator('.tvpair__title').innerText()).trim();
  const clock = (await tv.locator('.tvpair__clock').innerText()).trim();
  if (brand !== 'HAUSBOARD') fail('tv-wortmarke', brand);
  else if (hint !== 'Code am Handy eingeben') fail('tv-hinweis', hint);
  else if (title !== 'Koppeln') fail('tv-titel', title);
  else if (!/^\d{2}:\d{2}$/.test(clock)) fail('tv-uhr', clock);
  else if (!qrOk) fail('tv-qr', 'QR nicht geladen');
  else ok('tv-koppeln-aufbau', `Wortmarke, Uhr ${clock}, Titel, QR, Code`);
  results.measurements.tvPairing1920 = await measure(tv);
  checkMeasure('tv-koppeln-1920', results.measurements.tvPairing1920, 28, 56);
  await tv.screenshot({ path: `${OUT}/01-tv-koppeln-1920.png` });

  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.waitForTimeout(200);
  results.measurements.tvPairing1280 = await measure(tv);
  checkMeasure('tv-koppeln-1280', results.measurements.tvPairing1280, 28, 56);
  await tv.screenshot({ path: `${OUT}/01b-tv-koppeln-1280.png` });
  await tv.setViewportSize({ width: 1920, height: 1080 });

  // ---------- Handy: Code eingeben, anmelden, bestätigen ----------
  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  const phone = await phoneCtx.newPage();
  const phoneErrors = [];
  phone.on('pageerror', (e) => { phoneErrors.push(String(e)); console.log('PHONE_PAGEERROR', String(e)); });
  await phone.goto(`${BASE}/koppeln?code=${code}`, { waitUntil: 'domcontentloaded' });
  await phone.waitForSelector('.gate-login__passkey', { timeout: 15000 });
  const prefilled = await phone.locator('.koppel__input').inputValue();
  if (prefilled !== code) fail('handy-code-vorbelegt', prefilled);
  else ok('handy-code-vorbelegt');
  const phoneTitle = (await phone.locator('.koppel__title').innerText()).trim();
  if (phoneTitle !== 'Mit dem TV verbinden') fail('handy-titel', phoneTitle);
  results.measurements.phoneLogin = await measure(phone);
  checkMeasure('handy-koppeln-login', results.measurements.phoneLogin, 16, 44);
  await phone.screenshot({ path: `${OUT}/02-handy-koppeln-login-390.png` });

  await loginPin(phone, PIN1);
  await phone.waitForURL((u) => u.pathname === '/koppeln' && u.searchParams.get('code') === code, { timeout: 20000 });
  await phone.waitForSelector('.koppel__go', { timeout: 15000 });
  results.measurements.phoneConfirm = await measure(phone);
  checkMeasure('handy-koppeln-bestaetigen', results.measurements.phoneConfirm, 16, 44);
  await phone.screenshot({ path: `${OUT}/03-handy-koppeln-bestaetigen-390.png` });

  await phone.locator('.koppel__go').click();
  await phone.waitForURL((u) => u.pathname === '/fernbedienung/steuern', { timeout: 15000 });
  await phone.waitForSelector('[data-tvrc-mirror]', { timeout: 15000 });
  ok('handy-gekoppelt');

  await tv.waitForSelector('[data-tvs-root]', { timeout: 15000 });
  ok('tv-wechselt-start');
  await phone.waitForSelector('[data-tvrc-card="heute"][data-active="true"]', { timeout: 8000 });
  await tv.waitForSelector('[data-tvs-card="heute"][data-active="true"]', { timeout: 8000 });
  await phone.waitForFunction(() => /^\d{2}:\d{2}$/.test(document.querySelector('.tvrc__clock')?.textContent?.trim() ?? ''), { timeout: 6000 });

  // ---------- Spiegel: neuer TV-Start mit Keyarts ----------
  const mirror = await phone.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-tvrc-card]')].map((el) => ({
      slug: el.getAttribute('data-tvrc-card'),
      active: el.getAttribute('data-active') === 'true',
      img: el.querySelector('img')?.getAttribute('src'),
      labelInImage: el.querySelector('.tvrc__frame .tvrc__cardtitle')?.textContent?.trim(),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
    }));
    const activeEl = document.querySelector('[data-tvrc-card][data-active="true"]');
    const activeFrame = activeEl?.querySelector('.tvrc__frame');
    const activeCs = activeFrame ? getComputedStyle(activeFrame) : null;
    const titleEl = document.querySelector('.tvrc__mirror [data-tvrc-mirror-title]');
    const titleCs = titleEl ? getComputedStyle(titleEl) : null;
    const rule = document.querySelector('.tvrc__mirror .tvrc__rule');
    const ruleCs = rule ? getComputedStyle(rule) : null;
    const mir = document.querySelector('[data-tvrc-mirror]')?.getBoundingClientRect();
    const det = document.querySelector('[data-tvrc-detail]')?.getBoundingClientRect();
    const detImg = document.querySelector('[data-tvrc-detail] img');
    const back = document.querySelector('[data-tvrc-back]')?.getBoundingClientRect();
    const start = document.querySelector('[data-tvrc-start]')?.getBoundingClientRect();
    return {
      screen: document.querySelector('[data-tvrc-screen="start"]') ? 'start' : 'fehlt',
      cards,
      wordmark: document.querySelector('.tvrc__wordmark')?.textContent?.trim(),
      clock: document.querySelector('.tvrc__clock')?.textContent?.trim(),
      title: titleEl?.textContent?.trim(),
      titleFont: titleCs?.fontFamily || '',
      ruleBg: ruleCs?.backgroundColor || '',
      ruleH: ruleCs?.height || '',
      activeBorder: activeCs?.borderTopWidth || '',
      activeBorderColor: activeCs?.borderTopColor || '',
      bg: document.querySelector('.tvrc__bg img')?.getAttribute('src'),
      scrim: Boolean(document.querySelector('.tvrc__scrim')),
      detailTitle: document.querySelector('[data-tvrc-pagetitle]')?.textContent?.trim(),
      detailImg: detImg?.getAttribute('src'),
      detailRect: detImg ? { w: Math.round(detImg.getBoundingClientRect().width), h: Math.round(detImg.getBoundingClientRect().height) } : null,
      mirror: mir ? { w: Math.round(mir.width), h: Math.round(mir.height) } : null,
      detail: det ? { y: Math.round(det.y), h: Math.round(det.height) } : null,
      backY: back ? Math.round(back.y) : null,
      startY: start ? Math.round(start.y) : null,
      vh: window.innerHeight,
      scrollH: document.documentElement.scrollHeight,
    };
  });
  const expectSlugs = ['heute', 'essen', 'haus', 'tv', 'spiele'];
  const cardIssues = mirror.cards.filter((c, i) => c.slug !== expectSlugs[i] || c.img !== `/art/keyart/start/${expectSlugs[i]}.jpg` || c.labelInImage !== ['Heute', 'Essen', 'Haus', 'TV', 'Spiele'][i]);
  if (mirror.screen !== 'start') fail('spiegel-start', mirror.screen);
  else if (cardIssues.length) fail('spiegel-keyarts', JSON.stringify(cardIssues));
  else if (mirror.bg !== '/art/keyart/start/heute.jpg' || mirror.detailImg !== '/art/keyart/start/heute.jpg') fail('spiegel-bild', JSON.stringify({ bg: mirror.bg, detail: mirror.detailImg }));
  else if (mirror.wordmark !== 'HAUSBOARD' || !/^\d{2}:\d{2}$/.test(mirror.clock)) fail('spiegel-kopf', JSON.stringify({ wordmark: mirror.wordmark, clock: mirror.clock }));
  else if (mirror.title !== 'Heute' || !/serif/i.test(mirror.titleFont)) fail('spiegel-titel', JSON.stringify({ title: mirror.title, font: mirror.titleFont }));
  else if (mirror.ruleH !== '2px' || mirror.ruleBg !== 'rgb(201, 162, 39)') fail('spiegel-strich', JSON.stringify({ h: mirror.ruleH, bg: mirror.ruleBg }));
  else if (mirror.activeBorder !== '2px' || mirror.activeBorderColor !== 'rgb(201, 162, 39)') fail('spiegel-rahmen', JSON.stringify({ w: mirror.activeBorder, c: mirror.activeBorderColor }));
  else if (mirror.cards.filter((c) => c.active).length !== 1 || !mirror.cards.find((c) => c.active)?.slug) fail('spiegel-fokus', 'nicht genau eine aktive Karte');
  else if (!mirror.scrim) fail('spiegel-verlauf', 'fehlt');
  else if (!mirror.detailRect || mirror.detailRect.w < 300 || mirror.detailRect.h < 150) fail('karte-gross', JSON.stringify(mirror.detailRect));
  else if (mirror.scrollH > mirror.vh + 2) fail('handy-passt', `${mirror.scrollH} > ${mirror.vh}`);
  else if (!mirror.backY || !mirror.startY || mirror.backY < mirror.vh - 110 || mirror.startY < mirror.vh - 110) fail('knoepfe-unten', JSON.stringify({ backY: mirror.backY, startY: mirror.startY, vh: mirror.vh }));
  else ok('spiegel-aufbau', `5 Keyarts, Wortmarke+Uhr, Serientitel, Messingstrich 2px, Rahmen 2px, Karte groß ${mirror.detailRect.w}×${mirror.detailRect.h} px, Spiegel ${mirror.mirror.w}×${mirror.mirror.h} px`);

  results.measurements.phoneRemoteStart = await measure(phone);
  checkMeasure('handy-fernbedienung-start', results.measurements.phoneRemoteStart, 16, 44);
  results.measurements.tvStart = await measure(tv);
  checkMeasure('tv-start', results.measurements.tvStart, 28, 56);
  await tv.screenshot({ path: `${OUT}/04-tv-start-1920.png` });
  await phone.screenshot({ path: `${OUT}/05-handy-spiegel-start-390.png` });

  // ---------- Karte antippen: Handy sieht sie groß, TV wechselt dorthin ----------
  await phone.locator('[data-tvrc-card="essen"]').click();
  await tv.waitForURL((u) => u.pathname === '/tv/essen', { timeout: 10000 });
  ok('tv-oeffnet-essen', '/tv/essen');
  await phone.waitForFunction(
    () =>
      document.querySelector('[data-tvrc-mirror]')?.getAttribute('data-view') === 'page' &&
      document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') === 'essen' &&
      document.querySelectorAll('[data-tvrc-screen="start"] [data-tvrc-card]').length === 5 &&
      document.querySelector('[data-tvrc-pagetitle]')?.textContent?.trim() === 'Essen',
    { timeout: 10000 },
  );
  const opened = await phone.evaluate(() => {
    const img = document.querySelector('[data-tvrc-detail] img');
    const r = img?.getBoundingClientRect();
    const activeEl = document.querySelector('[data-tvrc-card][data-active="true"]');
    return {
      title: document.querySelector('[data-tvrc-pagetitle]')?.textContent?.trim(),
      mirrorTitle: document.querySelector('[data-tvrc-mirror-title]')?.textContent?.trim(),
      img: img?.getAttribute('src'),
      imgRect: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      active: activeEl?.getAttribute('data-tvrc-card'),
      activeBorder: activeEl ? getComputedStyle(activeEl.querySelector('.tvrc__frame')).borderTopWidth : '',
      cardCount: document.querySelectorAll('[data-tvrc-screen="start"] [data-tvrc-card]').length,
      actions: [...document.querySelectorAll('[data-tvrc-action]')].map((el) => el.textContent?.trim()),
      scrollH: document.documentElement.scrollHeight,
      vh: window.innerHeight,
    };
  });
  if (opened.title !== 'Essen' || opened.mirrorTitle !== 'Essen') fail('handy-karte-titel', JSON.stringify(opened));
  else if (opened.img !== '/art/keyart/start/essen.jpg') fail('handy-karte-keyart', opened.img);
  else if (!opened.imgRect || opened.imgRect.w < 300 || opened.imgRect.h < 120) fail('handy-karte-gross', JSON.stringify(opened.imgRect));
  else if (opened.active !== 'essen' || opened.activeBorder !== '2px' || opened.cardCount !== 5) fail('handy-spiegel-aktiv', JSON.stringify(opened));
  else if (opened.actions.length < 3) fail('handy-aktionen', JSON.stringify(opened.actions));
  else if (opened.scrollH > opened.vh + 2) fail('handy-karte-passt', `${opened.scrollH} > ${opened.vh}`);
  else ok('handy-karte-gross', `Essen ${opened.imgRect.w}×${opened.imgRect.h} px, Keyart essen.jpg, Spiegel bleibt Startreihe mit aktiver Karte`);
  results.measurements.phoneRemoteEssen = await measure(phone);
  checkMeasure('handy-fernbedienung-essen', results.measurements.phoneRemoteEssen, 16, 44);
  await phone.screenshot({ path: `${OUT}/06-handy-karte-essen-390.png` });
  await tv.screenshot({ path: `${OUT}/06b-tv-essen-1920.png` });

  // ---------- Zurück -> Start ----------
  await phone.locator('[data-tvrc-back]').click();
  await tv.waitForURL((u) => u.pathname === '/tv', { timeout: 10000 });
  await phone.waitForSelector('[data-tvrc-mirror][data-view="start"]', { timeout: 10000 });
  await phone.waitForSelector('[data-tvrc-card="essen"][data-active="true"]', { timeout: 8000 });
  await tv.waitForSelector('[data-tvs-card="essen"][data-active="true"]', { timeout: 8000 });
  ok('zurueck', 'TV /tv · Spiegel Startreihe mit Karte Essen aktiv');

  await phone.locator('[data-tvrc-card="haus"]').click();
  await tv.waitForURL((u) => u.pathname === '/tv/haus', { timeout: 10000 });
  await phone.waitForFunction(
    () =>
      document.querySelector('[data-tvrc-mirror]')?.getAttribute('data-view') === 'page' &&
      document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') === 'haus' &&
      document.querySelector('[data-tvrc-pagetitle]')?.textContent?.trim() === 'Haus',
    { timeout: 10000 },
  );
  const hausImg = await phone.locator('[data-tvrc-detail] img').getAttribute('src');
  if (hausImg !== '/art/keyart/start/haus.jpg') fail('handy-haus-keyart', hausImg);
  else ok('handy-karte-haus', 'Haus groß mit Keyart haus.jpg');
  await phone.screenshot({ path: `${OUT}/07-handy-karte-haus-390.png` });
  await tv.screenshot({ path: `${OUT}/07b-tv-haus-1920.png` });

  await phone.locator('[data-tvrc-start]').click();
  await tv.waitForURL((u) => u.pathname === '/tv', { timeout: 10000 });
  await phone.waitForSelector('[data-tvrc-mirror][data-view="start"]', { timeout: 10000 });
  ok('start', 'TV /tv · Spiegel Startreihe');

  // ---------- Handy: reduzierte Bewegung ----------
  await phone.emulateMedia({ reducedMotion: 'reduce' });
  await phone.waitForTimeout(100);
  const reduced = await phone.evaluate(() => {
    const d = (sel, prop) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el)[prop] : null;
    };
    return {
      card: d('[data-tvrc-card]', 'transitionDuration'),
      img: d('.tvrc__frame img', 'transitionDuration'),
      top: d('[data-tvrc-top], [data-tvrc-back]', 'transitionDuration'),
    };
  });
  if (reduced.card !== '0s' || reduced.img !== '0s') fail('reduzierte-bewegung', JSON.stringify(reduced));
  else ok('reduzierte-bewegung', JSON.stringify(reduced));
  await phone.emulateMedia({ reducedMotion: 'no-preference' });

  results.measurements.tvAfter = await measure(tv);
  results.pageErrors = { tv: tvErrors, phone: phoneErrors };
  if (tvErrors.length) fail('tv-pageerror', tvErrors.join(' | '));
  if (phoneErrors.length) fail('phone-pageerror', phoneErrors.join(' | '));
  await tvCtx.close();
  await phoneCtx.close();
} catch (e) {
  results.errors.push({ name: 'fatal', detail: String((e && e.stack) || e) });
  console.error('FATAL', e);
} finally {
  await browser.close();
  fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(results, null, 2));
  console.log('ERRORS', results.errors.length);
  console.log(JSON.stringify(results.errors, null, 2));
}
