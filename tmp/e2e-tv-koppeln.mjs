import fs from 'node:fs';
import { chromium } from '/workspace/chats/a22c8ecb003de5efe4e07d9a/node_modules/playwright/index.mjs';

const BASE = process.env.BASE ?? 'http://127.0.0.1:3000';
const OUT = '/workspace/chats/a22c8ecb003de5efe4e07d9a/screenshots/runde-tv-koppeln';
fs.mkdirSync(OUT, { recursive: true });
const PIN1 = process.env.PIN1;
const PIN2 = process.env.PIN2;
if (!PIN1 || !PIN2) throw new Error('PIN1/PIN2 missing');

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
    const idleOpen = !!document.querySelector('[data-tv-idle]');
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      // Der undurchsichtige Ruhebildschirm verdeckt alles darunter.
      if (idleOpen && !el.closest('[data-tv-idle]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const label = (el) => {
      const cls = typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      return el.tagName.toLowerCase() + cls;
    };
    const targets = [];
    for (const el of document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[role="listitem"],[tabindex="0"]')) {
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

async function swipe(page, dir) {
  const box = await page.locator('[data-tvrc-mirror]').boundingBox();
  const y = box.y + box.height / 2;
  const x = box.x + box.width / 2;
  const from = dir === 'left' ? x + 55 : x - 55;
  const to = dir === 'left' ? x - 55 : x + 55;
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move((from + to) / 2, y, { steps: 4 });
  await page.mouse.move(to, y, { steps: 4 });
  await page.mouse.up();
}

async function edgeBack(page) {
  const box = await page.locator('[data-tvrc-mirror]').boundingBox();
  const y = box.y + box.height / 2;
  const from = box.x + 4;
  const to = box.x + 150;
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move((from + to) / 2, y, { steps: 5 });
  await page.mouse.move(to, y, { steps: 5 });
  await page.mouse.up();
}

async function activeCard(page) {
  return await page.locator('[data-tvrc-card][data-active="true"]').getAttribute('data-tvrc-card');
}

async function loginPin(page, pin) {
  for (const d of pin) {
    await page.locator(`.code__key[aria-label="Ziffer ${d}"]`).click();
  }
  await page.locator('.code__key--go').click();
}

const browser = await chromium.launch({ headless: true });
try {
  // ---------- Code erneuert sich nach 5 Minuten von selbst ----------
  {
    const codeCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const codePage = await codeCtx.newPage();
    try {
      await codePage.clock.install();
      await codePage.goto(`${BASE}/tv`, { waitUntil: 'domcontentloaded' });
      await codePage.waitForSelector('[data-tv-pair-code]', { timeout: 15000 });
      const oldCode = (await codePage.locator('[data-tv-pair-code]').innerText()).trim();
      await codePage.clock.fastForward(286000);
      await codePage.waitForFunction(
        (c) => {
          const el = document.querySelector('[data-tv-pair-code]');
          return el && el.textContent.trim() !== c;
        },
        oldCode,
        { timeout: 10000 },
      );
      const newCode = (await codePage.locator('[data-tv-pair-code]').innerText()).trim();
      if (newCode === oldCode) fail('code-neu', 'gleich');
      else ok('code-neu', `nach 286 s neuer ${newCode.length}-stelliger Code`);
    } catch (e) {
      fail('code-neu', String(e));
    }
    await codeCtx.close();
  }

  // ---------- TV ohne Anmeldung ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvCtx.newPage();
  const tvErrors = [];
  tv.on('pageerror', (e) => tvErrors.push(String(e)));
  await tv.goto(`${BASE}/tv`, { waitUntil: 'domcontentloaded' });
  await tv.waitForSelector('[data-tv-pair-code]', { timeout: 15000 });
  const code = (await tv.locator('[data-tv-pair-code]').innerText()).trim();
  if (!/^\d{5}$/.test(code)) throw new Error('Ungültiger TV-Code');
  const pairingText = (await tv.locator('main').innerText()).trim();
  ok('tv-code', `${code.length} Ziffern`);
  const brandText = (await tv.locator('[data-tv-pair-brand]').innerText()).trim();
  const hintText = (await tv.locator('[data-tv-pair-hint]').innerText()).trim();
  const extraLines = pairingText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((l) => l !== code && l !== brandText && l !== hintText);
  if (brandText !== 'HAUSBOARD') fail('tv-wortmarke', brandText);
  else if (hintText !== 'Code am Handy eingeben') fail('tv-hinweis', hintText);
  else if (extraLines.length > 0) fail('tv-nur-code', JSON.stringify(extraLines));
  else ok('tv-nur-code', 'Wortmarke, QR, Code, eine Zeile');
  const qrOk = await tv.locator('[data-tv-pair-qr]').evaluate((img) => img.complete && img.naturalWidth > 0);
  if (!qrOk) fail('tv-qr', 'QR nicht geladen');
  else ok('tv-qr');
  results.measurements.tvPairing = await measure(tv);
  await tv.screenshot({ path: `${OUT}/01-tv-koppeln-1920.png` });

  // ---------- Handy 1: QR-Link, Anmeldung, Bestätigen ----------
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
  const codeInputVal = await phone.locator('.koppel__input').inputValue();
  if (codeInputVal !== code) fail('phone-code-prefill', 'stimmt nicht');
  else ok('phone-code-prefill');
  results.measurements.phoneLogin = await measure(phone);
  await phone.screenshot({ path: `${OUT}/02-handy-koppeln-login-390.png` });
  await loginPin(phone, PIN1);
  await phone.waitForURL((u) => u.pathname === '/koppeln' && u.searchParams.get('code') === code, { timeout: 20000 });
  await phone.waitForSelector('.koppel__go', { timeout: 15000 });
  results.measurements.phoneConfirm = await measure(phone);
  await phone.screenshot({ path: `${OUT}/03-handy-bestaetigen-390.png` });
  await phone.locator('.koppel__go').click();
  await phone.waitForURL((u) => u.pathname === '/fernbedienung/steuern', { timeout: 15000 });
  await phone.waitForSelector('[data-tvrc-mirror]', { timeout: 15000 });
  ok('phone-paired');

  // TV ist angemeldet -> Start
  await tv.waitForSelector('[data-tvs-root]', { timeout: 15000 });
  ok('tv-angemeldet', await tv.locator('[data-tvs-root]').getAttribute('data-tvs-active'));
  await phone.waitForSelector('[data-tvrc-screen="start"]', { timeout: 15000 });
  await phone.waitForSelector('[data-tvrc-card="heute"][data-active="true"]', { timeout: 5000 });
  await tv.waitForSelector('[data-tvs-card="heute"][data-active="true"]', { timeout: 5000 });
  ok('spiegeln-start', 'heute');
  const layout = await phone.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mirror = document.querySelector('[data-tvrc-mirror]')?.getBoundingClientRect();
    const detail = document.querySelector('[data-tvrc-detail]')?.getBoundingClientRect();
    const back = document.querySelector('[data-tvrc-back]')?.getBoundingClientRect();
    const start = document.querySelector('[data-tvrc-start]')?.getBoundingClientRect();
    const cards = [...document.querySelectorAll('[data-tvrc-card]')].map((el) => el.getBoundingClientRect());
    const activeEl = document.querySelector('[data-tvrc-card][data-active="true"]');
    const activeFrame = activeEl?.querySelector('.tvrc__frame');
    const img = document.querySelector('[data-tvrc-detail] img');
    return {
      vw, vh, scrollH: document.documentElement.scrollHeight,
      mirror: mirror ? { x: mirror.x, y: mirror.y, w: mirror.width, h: mirror.height } : null,
      detail: detail ? { y: detail.y, h: detail.height } : null,
      back: back ? { y: back.y, h: back.height } : null,
      start: start ? { y: start.y, h: start.height } : null,
      cardCount: cards.length,
      minCardW: cards.length ? Math.min(...cards.map((c) => c.width)) : 0,
      minCardH: cards.length ? Math.min(...cards.map((c) => c.height)) : 0,
      activeBorder: activeFrame ? getComputedStyle(activeFrame).borderTopWidth : '',
      detailImg: img ? { w: img.getBoundingClientRect().width, h: img.getBoundingClientRect().height } : null,
      detailTitle: document.querySelector('[data-tvrc-pagetitle]')?.textContent?.trim(),
      detailSatz: document.querySelector('.tvrc__detailsatz')?.textContent?.trim(),
    };
  });
  if (!layout.mirror || layout.mirror.x > 1 || layout.mirror.w < layout.vw - 1) fail('spiegel-volle-breite', JSON.stringify(layout.mirror));
  else if (layout.mirror.h < layout.vh * 0.4) fail('spiegel-obere-haelfte', `${layout.mirror.h} von ${layout.vh}`);
  else if (layout.cardCount !== 5 || layout.minCardW < 44 || layout.minCardH < 44) fail('spiegel-karten', JSON.stringify({ cardCount: layout.cardCount, minCardW: layout.minCardW, minCardH: layout.minCardH }));
  else if (layout.activeBorder !== '3px') fail('spiegel-fokus', layout.activeBorder);
  else if (!layout.detail || !layout.detailImg || layout.detailImg.w < 300 || layout.detailImg.h < 90) fail('karte-gross', JSON.stringify({ detail: layout.detail, img: layout.detailImg }));
  else if (!layout.detailTitle || !layout.detailSatz) fail('karte-text', JSON.stringify({ title: layout.detailTitle, satz: layout.detailSatz }));
  else if (!layout.back || !layout.start || layout.back.y < layout.vh - 110 || layout.start.y < layout.vh - 110) fail('knoepfe-unten', JSON.stringify({ vh: layout.vh, back: layout.back, start: layout.start }));
  else if (layout.scrollH > layout.vh + 2) fail('handy-passt', `${layout.scrollH} > ${layout.vh}`);
  else ok('spiegel-layout', `Spiegel ${Math.round(layout.mirror.w)}×${Math.round(layout.mirror.h)} px, Karte ${Math.round(layout.detailImg.w)}×${Math.round(layout.detailImg.h)} px, Knöpfe unten`);
  results.measurements.tvStart = await measure(tv);
  results.measurements.phoneRemote = await measure(phone);
  await tv.screenshot({ path: `${OUT}/04-tv-start-1920.png` });
  await phone.screenshot({ path: `${OUT}/05-handy-fernbedienung-390.png` });

  // ---------- Wischen spiegelt Fokus ----------
  await swipe(phone, 'left');
  await phone.waitForSelector('[data-tvrc-card="essen"][data-active="true"]', { timeout: 5000 });
  await tv.waitForSelector('[data-tvs-card="essen"][data-active="true"]', { timeout: 5000 });
  ok('wischen-spiegelt', 'heute -> essen');

  // ---------- Jede Karte öffnen und am TV prüfen ----------
  const cards = [
    { slug: 'heute', href: '/tv/buehne', title: 'Heute', expect: 'Heute', back: 'zurueck' },
    { slug: 'essen', href: '/tv/essen', title: 'Essen', expect: 'Kiste wählen', back: 'zurueck' },
    { slug: 'haus', href: '/tv/haus', title: 'Haus', expect: 'Haus', back: 'geste' },
    { slug: 'tv', href: '/tv/uebersicht', title: 'Übersicht', expect: 'Übersicht', back: 'zurueck' },
    { slug: 'spiele', href: '/tv/spiele', title: 'Spiele', expect: 'FamilieParty', back: 'start' },
  ];
  const waitMirrorFrame = async (href, keyword) => {
    const frame = await (async () => {
      for (let i = 0; i < 40; i++) {
        const found = phone.frames().find((f) => f.url().includes(href));
        if (found) return found;
        await phone.waitForTimeout(150);
      }
      return null;
    })();
    if (!frame) return { ok: false, why: `kein iframe ${href}` };
    await frame.waitForSelector('.tv-shell', { timeout: 10000 }).catch(() => {});
    const tvVisible = await frame.evaluate(() => {
      const el = document.querySelector('.tv-leinwand');
      const hint = document.querySelector('.tv-handy-hinweis');
      return Boolean(el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).display !== 'none' && (!hint || getComputedStyle(hint).display === 'none'));
    }).catch(() => false);
    if (!tvVisible) return { ok: false, why: 'TV-Inhalt im iframe nicht sichtbar' };
    let text = '';
    for (let i = 0; i < 40; i++) {
      text = (await frame.locator('.tv-shell').innerText().catch(() => '')).trim();
      if (text.toLowerCase().includes(keyword.toLowerCase())) return { ok: true, len: text.length };
      await phone.waitForTimeout(150);
    }
    return { ok: false, why: JSON.stringify(text.slice(0, 80)) };
  };
  for (const card of cards) {
    await phone.waitForSelector('[data-tvrc-screen="start"]', { timeout: 8000 });
    let active = await activeCard(phone);
    let guard = 0;
    while (active !== card.slug && guard < 6) {
      await swipe(phone, 'left');
      await phone
        .waitForFunction((s) => document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') === s, card.slug, { timeout: 2500 })
        .catch(() => {});
      active = await activeCard(phone);
      guard++;
    }
    await tv.waitForFunction((s) => document.querySelector(`[data-tvs-card="${s}"]`)?.getAttribute('data-active') === 'true', card.slug, { timeout: 5000 });
    await phone.locator(`[data-tvrc-card="${card.slug}"]`).click();
    await tv.waitForURL((u) => u.pathname === card.href, { timeout: 10000 });
    await tv.waitForLoadState('domcontentloaded').catch(() => {});
    await phone.waitForFunction(
      (t) => {
        const el = document.querySelector('[data-tvrc-pagetitle]');
        return Boolean(document.querySelector('[data-tvrc-screen="page"]')) && el && el.textContent.trim() === t;
      },
      card.title,
      { timeout: 10000 },
    );
    await phone.waitForSelector('[data-tvrc-iframe]', { timeout: 5000 });
    const iframeSrc = await phone.locator('[data-tvrc-iframe]').getAttribute('src');
    const frameCheck = await waitMirrorFrame(card.href, card.expect);
    if (iframeSrc !== `${card.href}?spiegel=1`) fail(`spiegel-iframe-${card.slug}`, iframeSrc || 'fehlt');
    else if (!frameCheck.ok) fail(`spiegel-inhalt-${card.slug}`, frameCheck.why);
    else ok(`karte-${card.slug}`, `${card.href} · TV zeigt ${card.title} · Spiegel zeigt echten TV-Inhalt`);
    await phone.waitForTimeout(450);
    await phone.screenshot({ path: `${OUT}/06-handy-karte-${card.slug}-390.png` });
    await tv.screenshot({ path: `${OUT}/06-tv-karte-${card.slug}-1920.png` });
    if (card.back === 'geste') {
      await edgeBack(phone);
    } else if (card.back === 'start') {
      await phone.locator('[data-tvrc-start]').click();
    } else {
      await phone.locator('[data-tvrc-back]').click();
    }
    await tv.waitForURL((u) => u.pathname === '/tv', { timeout: 10000 });
    await tv.waitForSelector('[data-tvs-root]', { timeout: 10000 });
    await phone.waitForSelector('[data-tvrc-screen="start"]', { timeout: 10000 });
    ok(`karte-${card.slug}-zurueck`, card.back);
  }

  // ---------- Kartenaktion vom Handy: Kistenstaffel öffnen und zurück ----------
  {
    await phone.waitForSelector('[data-tvrc-screen="start"]', { timeout: 8000 });
    let active = await activeCard(phone);
    let guard = 0;
    while (active !== 'essen' && guard < 6) {
      await swipe(phone, 'left');
      await phone.waitForFunction((s) => document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') === s, 'essen', { timeout: 2500 }).catch(() => {});
      active = await activeCard(phone);
      guard++;
    }
    await phone.locator('[data-tvrc-card="essen"]').click();
    await tv.waitForURL((u) => u.pathname === '/tv/essen', { timeout: 10000 });
    await phone.waitForSelector('[data-tvrc-action="/tv/kisten"]', { timeout: 8000 });
    const actionCount = await phone.locator('[data-tvrc-action]').count();
    await phone.locator('[data-tvrc-action="/tv/kisten"]').click();
    await tv.waitForURL((u) => u.pathname === '/tv/kisten', { timeout: 10000 });
    await phone.waitForFunction(() => document.querySelector('[data-tvrc-iframe]')?.getAttribute('src') === '/tv/kisten?spiegel=1', { timeout: 8000 });
    const actionFrame = await waitMirrorFrame('/tv/kisten', 'Kiste');
    if (actionCount < 3) fail('aktionen', String(actionCount));
    else if (!actionFrame.ok) fail('aktion-tv', actionFrame.why);
    else ok('aktion-kistenstaffel', `${actionCount} Aktionen · TV /tv/kisten · Spiegel /tv/kisten`);
    await phone.screenshot({ path: `${OUT}/06b-handy-aktion-kisten-390.png` });
    await tv.screenshot({ path: `${OUT}/06b-tv-aktion-kisten-1920.png` });
    await phone.locator('[data-tvrc-back]').click();
    await tv.waitForURL((u) => u.pathname === '/tv/essen', { timeout: 10000 });
    await phone.waitForSelector('[data-tvrc-screen="page"]', { timeout: 6000 });
    ok('aktion-zurueck', '/tv/kisten -> /tv/essen');
    await phone.locator('[data-tvrc-back]').click();
    await tv.waitForURL((u) => u.pathname === '/tv', { timeout: 10000 });
    await phone.waitForSelector('[data-tvrc-screen="start"]', { timeout: 10000 });
    ok('aktion-zurueck-start', '/tv/essen -> /tv');
  }

  // ---------- Zweites Handy: zuletzt gekoppelt steuert ----------
  await tv.locator('[data-tvs-pair]').click();
  await tv.waitForURL((u) => u.pathname === '/tv/koppeln', { timeout: 8000 });
  await tv.waitForSelector('[data-tv-pair-code]', { timeout: 15000 });
  const code2 = (await tv.locator('[data-tv-pair-code]').innerText()).trim();
  const phone2Ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });
  const phone2 = await phone2Ctx.newPage();
  phone2.on('pageerror', (e) => results.errors.push({ name: 'phone2-pageerror', detail: String(e) }));
  await phone2.goto(`${BASE}/koppeln?code=${code2}`, { waitUntil: 'domcontentloaded' });
  await phone2.waitForSelector('.gate-login__passkey', { timeout: 15000 });
  await loginPin(phone2, PIN2);
  await phone2.waitForURL((u) => u.pathname === '/koppeln' && u.searchParams.get('code') === code2, { timeout: 20000 });
  await phone2.waitForSelector('.koppel__go', { timeout: 15000 });
  await phone2.locator('.koppel__go').click();
  await phone2.waitForURL((u) => u.pathname === '/fernbedienung/steuern', { timeout: 15000 });
  await phone2.waitForSelector('[data-tvrc-screen="start"]', { timeout: 15000 });
  await tv.waitForURL((u) => u.pathname === '/tv', { timeout: 12000 });
  await tv.waitForSelector('[data-tvs-root]', { timeout: 10000 });
  await phone.waitForSelector('[data-tvrc-lock]', { timeout: 8000 });
  const lockText = (await phone.locator('[data-tvrc-lock]').innerText()).trim();
  if (lockText !== 'Selina steuert gerade') fail('zwei-handys-lock', lockText);
  else ok('zwei-handys-lock', lockText);
  if ((await phone2.locator('[data-tvrc-lock]').count()) > 0) fail('zwei-handys-aktiv', 'Handy 2 zeigt Sperre');
  else ok('zwei-handys-aktiv');
  results.measurements.phoneLocked = await measure(phone);
  await phone.screenshot({ path: `${OUT}/07-handy-zwei-steuert-390.png` });
  await phone2.screenshot({ path: `${OUT}/08-handy-zwei-aktiv-390.png` });
  const beforeFocus = await activeCard(phone2);
  await swipe(phone2, 'left');
  await phone2.waitForFunction((b) => document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') !== b, beforeFocus, { timeout: 5000 });
  const newFocus = await activeCard(phone2);
  await phone.waitForFunction((f) => document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') === f, newFocus, { timeout: 5000 });
  await tv.waitForFunction((f) => document.querySelector(`[data-tvs-card="${f}"]`)?.getAttribute('data-active') === 'true', newFocus, { timeout: 5000 });
  ok('zwei-handys-spiegeln', `${beforeFocus} -> ${newFocus}`);
  await phone.locator('[data-tvrc-card="spiele"]').click();
  await phone.waitForTimeout(900);
  if (!tv.url().endsWith('/tv')) fail('zwei-handys-readonly', tv.url());
  else ok('zwei-handys-readonly');
  void newFocus;

  // ---------- Verbindung weg und neu verbinden ----------
  await phone2Ctx.setOffline(true);
  await phone2.waitForSelector('[data-tvrc-lost]', { timeout: 8000 });
  const lostText = (await phone2.locator('[data-tvrc-lost]').innerText()).trim();
  if (!lostText.includes('Verbindung weg.')) fail('verbindung-weg', lostText);
  else ok('verbindung-weg', lostText.replace(/\n/g, ' / '));
  results.measurements.phoneLost = await measure(phone2);
  await phone2.screenshot({ path: `${OUT}/09-handy-verbindung-weg-390.png` });
  await phone2Ctx.setOffline(false);
  await phone2.locator('[data-tvrc-reconnect]').click();
  await phone2.waitForFunction(() => !document.querySelector('[data-tvrc-lost]'), { timeout: 8000 });
  await phone2.waitForSelector('[data-tvrc-screen="start"]', { timeout: 8000 });
  ok('neu-verbunden');
  const beforeRe = await activeCard(phone2);
  await swipe(phone2, 'left');
  await phone2.waitForFunction((b) => document.querySelector('[data-tvrc-card][data-active="true"]')?.getAttribute('data-tvrc-card') !== b, beforeRe, { timeout: 5000 });
  ok('nach-reconnect-steuert');
  // Letzten Befehl vom Handy ankommen lassen, bevor die Ruhe-Uhr startet.
  await phone2.waitForTimeout(700);

  // ---------- Ruhebildschirm nach 2 Minuten ----------
  const storage = await tvCtx.storageState();
  const idleCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: storage });
  const idlePage = await idleCtx.newPage();
  try {
    await idlePage.clock.install();
    await idlePage.goto(`${BASE}/tv`, { waitUntil: 'domcontentloaded' });
    await idlePage.waitForSelector('[data-tvs-root]', { timeout: 15000 });
    await idlePage.clock.fastForward(121000);
    await idlePage.waitForSelector('[data-tv-idle]', { timeout: 6000 });
    const clockText = (await idlePage.locator('[data-tv-idle-clock]').innerText()).trim();
    if (!/^\d{2}:\d{2}$/.test(clockText)) fail('ruhe-uhr', clockText);
    else ok('ruhe-uhr', clockText);
    if ((await idlePage.locator('.tvidle__house').count()) < 1) fail('ruhe-haus', 'fehlt');
    else ok('ruhe-haus');
    await idlePage.waitForTimeout(150);
    await idlePage.screenshot({ path: `${OUT}/10-tv-ruhebildschirm-1920.png` });
    results.measurements.tvIdle = await measure(idlePage);
    await idlePage.mouse.click(960, 540);
    await idlePage.waitForFunction(() => !document.querySelector('[data-tv-idle]'), { timeout: 4000 });
    ok('ruhe-aufwachen');
  } catch (e) {
    fail('ruhebildschirm', String(e));
  }
  await idleCtx.close();

  results.measurements.phoneAfterAll = await measure(phone);
  results.pageErrors = { tv: tvErrors, phone: phoneErrors };
  if (tvErrors.length) fail('tv-pageerror', tvErrors.join(' | '));
  if (phoneErrors.length) fail('phone-pageerror', phoneErrors.join(' | '));
  await tvCtx.close();
  await phoneCtx.close();
  await phone2Ctx.close();
} catch (e) {
  results.errors.push({ name: 'fatal', detail: String((e && e.stack) || e) });
  console.error('FATAL', e);
} finally {
  await browser.close();
  fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(results, null, 2));
  console.log('ERRORS', results.errors.length);
  console.log(JSON.stringify(results.errors, null, 2));
}
