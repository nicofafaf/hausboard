import fs from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { chromium } from "playwright";

/**
 * Welle I + J: TV-Raster und Atmosphäre prüfen (Playwright).
 *
 * Runde 26: 21 Bühnen (16 bisherige inkl. der fünf TvBuehne-Stufen, dazu
 * /tv/essen/alltag, /tv/essen/duell, /tv/essen/sammlung, /tv/rueckblick,
 * /tv/familieparty) × 2 Auflösungen = 42 Fälle.
 *
 * Prüft je Bühne bei 1280x720 und 1920x1080:
 *   - 0 Textüberlappungen, 0 abgeschnittene Elemente, 0 Elemente außerhalb
 *   - kein Scrollen, Text >= 28 px, Ziele >= 56 px
 *   - Farbtastenleiste vollständig im Bild, nicht mit dem Dock überlappend
 *   - TvFace als reiner warmer Hintergrund: kein Wasserzeichen, kein Icon, Rahmenlinie aus
 *   - 380-ms-Überblendung, Pause bei Berührung, reduzierte Bewegung
 *
 * Aufruf (Server muss laufen, TV-Gerät ist gekoppelt):
 *   TV_STATE=tmp/r19-tv-state.json BASE=http://127.0.0.1:3012 \
 *     QA_CHROME=/pfad/zu/chrome node scripts/tv-welle-i-check.mjs
 *
 * Optionen: TV_OUT (Screenshot-Ordner), TV_JSON (Messwerte), TV_LABEL,
 * TV_REDUCED=1 (reduzierte Bewegung für den ganzen Lauf).
 * Exit-Code 1, sobald ein Fall eine Anforderung verletzt.
 */

const prisma = new PrismaClient();
const BASE = process.env.TV_BASE ?? process.env.BASE ?? 'http://127.0.0.1:3012';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const OUT = process.env.TV_OUT ?? process.env.R20_DIR ?? 'screenshots/design-i/nachher';
const JSON_OUT = process.env.TV_JSON ?? process.env.R20_JSON ?? 'tmp/tv-welle-i.json';
const LABEL = process.env.TV_LABEL ?? process.env.R20_LABEL ?? 'nachher';
fs.mkdirSync(OUT, { recursive: true });

async function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.QA_CHROME || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
}

const CASES = [
  { label: 'heute', route: '/tv', stage: 'heute', face: 'heute' },
  { label: 'buehne', route: '/tv/buehne', stage: 'heute', face: 'buehne' },
  { label: 'haushalt', route: '/tv/buehne', stage: 'haushalt', face: 'haushalt' },
  { label: 'haus3d', route: '/tv/buehne', stage: 'haus3d', face: 'haus3d' },
  { label: 'spiele', route: '/tv/buehne', stage: 'spiele', face: 'spiele' },
  { label: 'essen-buehne', route: '/tv/buehne', stage: 'essen', face: 'essen' },
  { label: 'haus', route: '/tv/haus', stage: 'haus', face: 'haus' },
  { label: 'muell', route: '/tv/muell', stage: 'muell', face: 'muell' },
  { label: 'essen', route: '/tv/essen', stage: 'essen', face: 'essen' },
  { label: 'essen-alltag', route: '/tv/essen/alltag', stage: 'essen', face: 'essen' },
  { label: 'essen-duell', route: '/tv/essen/duell', stage: 'essen', face: 'essen' },
  { label: 'essen-sammlung', route: '/tv/essen/sammlung', stage: 'essen', face: 'essen' },
  { label: 'zug', route: '/tv/zug', stage: 'zug', face: 'zug' },
  { label: 'kisten', route: '/tv/kisten', stage: 'kisten', face: 'kisten' },
  { label: 'chronik', route: '/tv/chronik', stage: 'chronik', face: 'chronik' },
  { label: 'rueckblick', route: '/tv/rueckblick', stage: 'chronik', face: 'chronik' },
  { label: 'budget', route: '/tv/budget', stage: 'budget', face: 'budget' },
  { label: 'sonntag', route: '/tv/sonntag', stage: 'sonntag', face: 'sonntag' },
  { label: 'koppeln', route: '/tv/koppeln', stage: 'heute', face: 'koppeln' },
  { label: 'familieparty', route: '/tv/familieparty', stage: 'spiele', face: 'spiele' },
  { label: 'uebersicht', route: '/tv/uebersicht', stage: 'uebersicht', face: 'uebersicht' },
];

async function setStage(stage) {
  await prisma.tvStage.upsert({
    where: { id: 'haushalt' },
    create: { id: 'haushalt', stage, updatedAt: new Date() },
    update: { stage, updatedAt: new Date() },
  });
}

const measure = (page) =>
  page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1) return false;
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) <= 0.02) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    };
    const parse = (s) => {
      const m = (s || '').match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(',').map((v) => parseFloat(v));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const lum = (c) => {
      const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const comp = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const bgOf = (el) => {
      let cur = el;
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') return { r: 11, g: 13, b: 16, a: 1 };
        const c = parse(cs.backgroundColor);
        if (c && c.a >= 0.5) return { r: c.r, g: c.g, b: c.b, a: 1 };
        cur = cur.parentElement;
      }
      return { r: 11, g: 13, b: 16, a: 1 };
    };

    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t) continue;
      const el = n.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (rects.length === 0) continue;
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      const bg = bgOf(el);
      const r = el.getBoundingClientRect();
      textEls.push({
        el,
        t: t.slice(0, 80),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || '').slice(0, 60),
        tag: el.tagName,
        rect: r,
        rects,
        fg: cs.color,
        bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
        ratio: fg ? Math.round(ratio(comp(fg, bg), bg) * 100) / 100 : 0,
      });
    }

    const focusables = [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])')].filter(vis);
    const targets = focusables.map((el) => {
      const r = el.getBoundingClientRect();
      return { t: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 44), w: Math.round(r.width), h: Math.round(r.height), cls: (el.className?.toString?.() || '').slice(0, 50), tag: el.tagName };
    });

    const overlaps = [];
    for (let i = 0; i < textEls.length; i += 1) {
      for (let j = i + 1; j < textEls.length; j += 1) {
        const a = textEls[i];
        const b = textEls[j];
        if (a.el.contains(b.el) || b.el.contains(a.el) || a.el === b.el) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ix > 3 && iy > 3) {
              overlaps.push({ a: a.t.slice(0, 40), aCls: a.cls, b: b.t.slice(0, 40), bCls: b.cls, ix: Math.round(ix), iy: Math.round(iy) });
            }
          }
        }
      }
    }

    const clipped = [...document.querySelectorAll('*')].filter((el) => {
      if (el.tagName === 'HTML' || el.tagName === 'BODY' || !vis(el)) return false;
      if (el.closest('.tvkeys') || el.closest('.tvb__dock')) return false;
      const cs = getComputedStyle(el);
      const clipY = ['hidden', 'clip'].includes(cs.overflowY) && el.scrollHeight - el.clientHeight > 4;
      const clipX = ['hidden', 'clip'].includes(cs.overflowX) && el.scrollWidth - el.clientWidth > 4;
      return clipY || clipX;
    }).slice(0, 16).map((el) => {
      const cs = getComputedStyle(el);
      return { cls: (el.className?.toString?.() || '').slice(0, 60), tag: el.tagName, t: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40), sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth, ov: `${cs.overflowY}/${cs.overflowX}` };
    });

    const offscreen = [...document.querySelectorAll('*')].filter((el) => {
      if (el.tagName === 'HTML' || el.tagName === 'BODY' || !vis(el)) return false;
      if (el.closest('.tvkeys') || el.closest('.tvb__dock')) return false;
      const r = el.getBoundingClientRect();
      return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
    }).slice(0, 16).map((el) => {
      const r = el.getBoundingClientRect();
      return { cls: (el.className?.toString?.() || '').slice(0, 60), tag: el.tagName, t: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 36), l: Math.round(r.left), t2: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) };
    });

    const keysEl = [...document.querySelectorAll('.tvkeys')].find(vis);
    let keys = null;
    if (keysEl) {
      const r = keysEl.getBoundingClientRect();
      const items = [...keysEl.querySelectorAll('.tvkeys__item')].map((el) => {
        const b = el.getBoundingClientRect();
        return { t: (el.innerText || '').trim().replace(/\s+/g, ' '), l: Math.round(b.left), r: Math.round(b.right), t2: Math.round(b.top), b2: Math.round(b.bottom) };
      });
      const ok = r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && keysEl.scrollWidth <= keysEl.clientWidth + 1 && keysEl.scrollHeight <= keysEl.clientHeight + 1 && items.every((it) => it.l >= r.left - 1 && it.r <= r.right + 1 && it.t2 >= r.top - 1 && it.b2 <= r.bottom + 1);
      keys = { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), ok, items };
    }
    const dockEl = [...document.querySelectorAll('.tvb__dock')].find(vis);
    let dock = null;
    if (dockEl) {
      const r = dockEl.getBoundingClientRect();
      dock = { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) };
    }
    const keysDock = keys && dock ? !(keys.r <= dock.l || keys.l >= dock.r || keys.b <= dock.t || keys.t >= dock.b) : null;
    const face = (() => {
      const el = document.querySelector('.tvface');
      if (!el) return null;
      const icon = el.querySelector('svg');
      const r = el.getBoundingClientRect();
      const ir = icon ? icon.getBoundingClientRect() : null;
      const ics = icon ? getComputedStyle(icon) : null;
      const frame = el.querySelector('.tvface__frame');
      const bg = getComputedStyle(el).backgroundImage;
      return {
        topic: el.getAttribute('data-topic'),
        icon: Boolean(icon),
        paths: icon ? icon.querySelectorAll('path,circle,rect,ellipse,line,polyline,polygon').length : 0,
        stroke: ics ? ics.strokeWidth : null,
        color: ics ? ics.color : null,
        opacity: ics ? ics.opacity : null,
        bg,
        radial: bg.includes('radial-gradient'),
        frame: Boolean(frame),
        frameBorder: frame ? getComputedStyle(frame).borderTopWidth : null,
        // Welle 1: Der Hintergrund füllt den Inhaltsbereich über der Fußzeile.
        covers: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight - 140,
        l: Math.round(r.left),
        t: Math.round(r.top),
        r: Math.round(r.right),
        b: Math.round(r.bottom),
        iconW: ir ? Math.round(ir.width) : 0,
        iconH: ir ? Math.round(ir.height) : 0,
      };
    })();
    const rootEl = document.querySelector('.tvframe');
    const rootCs = rootEl ? getComputedStyle(rootEl) : null;
    const sceneEl = [...document.querySelectorAll('.tvb__scene, .stv__scene, .tvu__grossinhalt, .tvb__view')].find(vis);
    const scs = sceneEl ? getComputedStyle(sceneEl) : null;
    const motion = rootCs
      ? {
          cls: 'tvframe',
          name: rootCs.animationName,
          duration: rootCs.animationDuration,
          ms: Math.round(parseFloat(rootCs.animationDuration) * 1000),
          sceneName: scs ? scs.animationName : null,
          sceneMs: scs ? Math.round(parseFloat(scs.animationDuration) * 1000) : null,
        }
      : null;

    const ih = innerHeight;
    const iw = innerWidth;
    return {
      path: location.pathname + location.search,
      title: document.title,
      doc: { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, ih, iw, bh: document.body.scrollHeight, bw: document.body.scrollWidth },
      scrollNeeded: document.documentElement.scrollHeight > ih + 1 || document.documentElement.scrollWidth > iw + 1 || document.body.scrollHeight > ih + 1 || document.body.scrollWidth > iw + 1,
      minText: [...textEls].sort((a, b) => a.px - b.px)[0] ?? null,
      below28: textEls.filter((x) => x.px < 28).slice(0, 12).map((x) => ({ t: x.t.slice(0, 40), px: x.px, cls: x.cls })),
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      below56: targets.filter((t) => t.w < 56 || t.h < 56).slice(0, 12),
      lowContrast: textEls.filter((x) => x.ratio > 0 && x.ratio < 4.5).sort((a, b) => a.ratio - b.ratio).slice(0, 10).map((x) => ({ t: x.t.slice(0, 40), ratio: x.ratio, fg: x.fg, bg: x.bg, cls: x.cls })),
      overlaps: overlaps.slice(0, 16),
      overlapCount: overlaps.length,
      clipped,
      offscreen,
      keys,
      dock,
      keysDock,
      face,
      motion,
      textCount: textEls.length,
      targetCount: targets.length,
    };
  });

const browser = await launchBrowser();
const out = { label: LABEL, cases: {}, errors: [], failures: [], touchPause: null, reduced: null };
const tvState = process.env.TV_STATE ?? 'tmp/r19-tv-state.json';
if (!fs.existsSync(tvState)) {
  console.error(`TV_STATE fehlt: ${tvState} (Storage-State eines gekoppelten TV-Geräts setzen)`);
  process.exit(2);
}

for (const [w, h] of [[1280, 720], [1920, 1080]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, storageState: tvState, reducedMotion: process.env.R20_REDUCED === '1' ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  for (const c of CASES) {
    const key = `${c.label}-${w}`;
    const file = `${OUT}/${c.label}-${w}x${h}.png`;
    try {
      await setStage(c.stage);
      await page.goto(BASE + c.route, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await sleep(1700);
      const data = await measure(page);
      await page.screenshot({ path: file });
      data.shot = file;
      out.cases[key] = data;
      const face = data.face;
      const faceOk = Boolean(face && face.topic === c.face && face.covers && face.radial && !face.icon && !face.frame && face.bg.includes('201, 162, 39'));
      const motionOk = Boolean(data.motion && data.motion.ms === 380 && data.motion.name !== 'none' && (data.motion.sceneMs === null || data.motion.sceneMs === 380));
      data.faceOk = faceOk;
      data.motionOk = motionOk;
      const reasons = [];
      if (data.below28.length) reasons.push(`text<28 (${data.below28.length})`);
      if (data.below56.length) reasons.push(`target<56 (${data.below56.length})`);
      if (data.overlapCount) reasons.push(`overlaps (${data.overlapCount})`);
      if (data.clipped.length) reasons.push(`clipped (${data.clipped.length})`);
      if (data.offscreen.length) reasons.push(`offscreen (${data.offscreen.length})`);
      if (data.scrollNeeded) reasons.push('scroll');
      // Runde 26: WeekPackTv (/tv/essen/alltag) und die Sammlung haben keine
      // Farbtasten-Leiste; fehlt sie, ist das kein Fehler. Ist sie da, gelten
      // die bisherigen Regeln (vollständig im Bild, nicht über dem Dock).
      const keysOk = data.keys ? data.keys.ok : true;
      if (!keysOk) reasons.push('keys');
      if (data.keysDock === true) reasons.push('keysDock');
      if (!faceOk) reasons.push('face');
      if (!motionOk) reasons.push(`motion(${data.motion?.ms ?? '-'}ms)`);
      if (reasons.length) out.failures.push({ key, reasons });
      console.log(`${LABEL} ${key} path=${data.path} minText=${data.minText?.px} below28=${data.below28.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : '-'} below56=${data.below56.length} overlaps=${data.overlapCount} clipped=${data.clipped.length} offscreen=${data.offscreen.length} scroll=${data.scrollNeeded} keysOk=${data.keys ? data.keys.ok : '—'} keysDock=${data.keysDock} face=${face?.topic ?? '-'}/${face?.icon ?? '-'} faceOk=${faceOk} motion=${data.motion?.ms ?? '-'}ms/${data.motion?.name ?? '-'} motionOk=${motionOk}`);
      if (data.below28.length) console.log('  below28', JSON.stringify(data.below28.slice(0, 3)));
      if (data.below56.length) console.log('  below56', JSON.stringify(data.below56.slice(0, 3)));
      if (data.overlaps.length) console.log('  overlaps', JSON.stringify(data.overlaps.slice(0, 4)));
      if (data.clipped.length) console.log('  clipped', JSON.stringify(data.clipped.slice(0, 3)));
      if (data.offscreen.length) console.log('  offscreen', JSON.stringify(data.offscreen.slice(0, 3)));
      if (data.lowContrast.length) console.log('  lowContrast', JSON.stringify(data.lowContrast.slice(0, 3)));
    } catch (err) {
      out.errors.push({ key, route: c.route, error: String(err).slice(0, 240) });
      console.log('ERR', key, String(err).slice(0, 180));
    }
  }
  await ctx.close();
}

// Pause bei Berührung und reduzierte Bewegung einmal exemplarisch prüfen.
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: tvState });
  const page = await ctx.newPage();
  await setStage('heute');
  await page.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(900);
  const before = await page.evaluate(() => {
    const root = document.querySelector('.tvb');
    const scene = document.querySelector('.tvb__scene');
    return { pausedAttr: root?.getAttribute('data-touch-paused'), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  await page.locator('.tvb').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, isPrimary: true });
  await sleep(120);
  const during = await page.evaluate(() => {
    const root = document.querySelector('.tvb');
    const scene = document.querySelector('.tvb__scene');
    return { pausedAttr: root?.getAttribute('data-touch-paused'), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  await page.locator('.tvb').dispatchEvent('pointerup', { pointerType: 'touch', pointerId: 7, isPrimary: true });
  await sleep(120);
  const after = await page.evaluate(() => {
    const root = document.querySelector('.tvb');
    const scene = document.querySelector('.tvb__scene');
    return { pausedAttr: root?.getAttribute('data-touch-paused'), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  out.touchPause = { before, during, after, ok: before.pausedAttr === 'false' && during.pausedAttr === 'true' && during.play === 'paused' && after.pausedAttr === 'false' && after.play !== 'paused' };
  console.log('touchPause', JSON.stringify(out.touchPause));
  if (!out.touchPause.ok) out.failures.push({ key: 'touchPause', reasons: ['touch-pause'] });
  await ctx.close();

  const rctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: tvState, reducedMotion: 'reduce' });
  const rpage = await rctx.newPage();
  await rpage.goto(BASE + '/tv/buehne', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(700);
  const rm = await rpage.evaluate(() => {
    const scene = document.querySelector('.tvb__scene');
    const cs = scene ? getComputedStyle(scene) : null;
    return { name: cs?.animationName ?? null, duration: cs?.animationDuration ?? null };
  });
  out.reduced = { ...rm, ok: rm.name === 'none' };
  console.log('reduced', JSON.stringify(out.reduced));
  if (!out.reduced.ok) out.failures.push({ key: 'reducedMotion', reasons: ['reduced-motion'] });
  await rctx.close();
} catch (err) {
  out.errors.push({ key: 'extras', error: String(err).slice(0, 240) });
  console.log('ERR extras', String(err).slice(0, 180));
}

out.summary = { cases: Object.keys(out.cases).length, failures: out.failures.length + out.errors.length };
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log('DONE', LABEL, 'cases', Object.keys(out.cases).length, 'errors', out.errors.length, 'failures', out.failures.length);
if (out.failures.length) console.log('FAILURES', JSON.stringify(out.failures.slice(0, 12)));
await prisma.$disconnect();
await browser.close();
process.exitCode = out.failures.length || out.errors.length ? 1 : 0;
