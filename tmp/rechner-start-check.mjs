/**
 * Prüft den Start am Rechner (/): 1440x900 und 1280x800.
 * Keyart rechts, Textblock links, fünf Karten mit Keyarts und Namen im Bild,
 * aktive Karte hell mit 2-px-Messingrand, Rest abgedunkelt. Mouse-Hover und
 * Pfeiltasten mit Umlauf, Enter öffnet. Kein Überlauf, Schrift >= 16 px,
 * Ziele >= 44 px, Kontrast >= 4,5:1 (aus Screenshot-Pixeln gemessen),
 * Farben nur aus der Palette, prefers-reduced-motion, Handy bleibt schmal.
 *
 * Aufruf: BASE=http://127.0.0.1:3017 node tmp/rechner-start-check.mjs
 */
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const OUT = "screenshots/runde-rechner-start";
const FFMPEG = process.env.FFMPEG ?? "/opt/freebuff/ffmpeg/b6.1.1/ffmpeg";
fs.mkdirSync(OUT, { recursive: true });

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const CODE = "51808";
const CARDS = [
  { slug: "heute", titel: "Start", href: "/", art: "/art/keyart/start/heute.jpg" },
  { slug: "essen", titel: "Essen", href: "/essen", art: "/art/keyart/start/essen.jpg" },
  { slug: "haus", titel: "Haus", href: "/haus", art: "/art/keyart/start/haus.jpg" },
  { slug: "tv", titel: "TV", href: "/fernbedienung", art: "/art/keyart/start/tv.jpg" },
  { slug: "spiele", titel: "Spiele", href: "/bereich/spiele", art: "/art/keyart/start/spiele.jpg" },
];

function parseRgb(value) {
  const m = String(value).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (p.length < 3) return null;
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
function lum([r, g, b]) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a, b) {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Neue Personen landen zuerst in der Einrichtung (/willkommen): überspringen
// und warten, bis die Startseite wirklich steht.
async function zurStartseite(page) {
  const sel = page.viewportSize() && page.viewportSize().width >= 1024 ? "[data-dstart]" : "[data-hstart]";
  for (let i = 0; i < 16; i++) {
    const pfad = new URL(page.url()).pathname;
    if (pfad === "/" && (await page.locator(sel).isVisible().catch(() => false))) return;
    if (pfad !== "/") {
      const spaeter = page.getByText("Später einrichten", { exact: true });
      if ((await spaeter.count()) > 0 && (await spaeter.first().isVisible().catch(() => false))) {
        await spaeter.first().click().catch(() => {});
      } else {
        await page.goto(BASE + "/", { waitUntil: "domcontentloaded" }).catch(() => {});
      }
    }
    await page.waitForTimeout(800);
  }
}

async function login(page) {
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-firstvisit="open"], [data-person-id="nico"]', { timeout: 15000 });
  if (await page.$('[data-firstvisit="open"]')) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(200);
  }
  await page.waitForSelector('[data-person-id="nico"]', { timeout: 15000 });
  await page.click('[data-person-id="nico"]');
  await page.waitForSelector('[data-login-step="code"]');
  for (const digit of CODE) {
    await page.click(`button[aria-label="Ziffer ${digit}"]`);
  }
  await Promise.all([
    page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 20000 }),
    page.click("button.login__key--go"),
  ]);
  await page.waitForLoadState("networkidle");
  await zurStartseite(page);
  await page.waitForSelector("[data-dstart]", { timeout: 15000 });
  const welcome = await page.$('[data-firstvisit="open"]');
  if (welcome) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(200);
  }
}

async function measure(page, outName) {
  await page.waitForTimeout(350);
  const data = await page.evaluate(() => {
    const root = document.querySelector("[data-dstart]");
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const label = (el) =>
      el.tagName.toLowerCase() +
      (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");

    const texts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.replace(/\s+/g, " ").trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || !visible(el)) continue;
      const cs = getComputedStyle(el);
      const range = document.createRange();
      range.selectNodeContents(node);
      const rr = range.getBoundingClientRect();
      if (rr.width < 1 || rr.height < 1) continue;
      texts.push({ el: label(el), text: t.slice(0, 60), font: parseFloat(cs.fontSize), color: cs.color });
    }

    const probes = [];
    const probeSelectors = [
      ".dstart__brand",
      ".dstart__clock",
      ".dstart__date",
      ".dstart__title",
      ".dstart__status",
      ".dstart__pill",
      ".dstart__label",
    ];
    for (const sel of probeSelectors) {
      for (const el of root.querySelectorAll(sel)) {
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let tn;
        while ((tn = w.nextNode())) {
          if (!tn.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(tn);
          const rr = range.getBoundingClientRect();
          if (rr.width < 1 || rr.height < 1) continue;
          minX = Math.min(minX, rr.x);
          minY = Math.min(minY, rr.y);
          maxX = Math.max(maxX, rr.right);
          maxY = Math.max(maxY, rr.bottom);
        }
        if (!Number.isFinite(minX)) continue;
        probes.push({
          el: label(el),
          text: (el.textContent || "").trim().slice(0, 40),
          color: cs.color,
          rect: { x: minX, y: minY, w: maxX - minX, h: maxY - minY },
        });
      }
    }

    const targets = [];
    for (const el of root.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[tabindex="0"]')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      targets.push({
        el: label(el),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
      });
    }

    const paletteViolations = [];
    const seen = new Set();
    const inPalette = (c) => PALETTE_SOME(c);
    function PALETTE_SOME(c) {
      const pal = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
      return pal.some(([r, g, b]) => r === c.r && g === c.g && b === c.b);
    }
    for (const el of root.querySelectorAll("*")) {
      if (!visible(el)) continue;
      if (["IMG", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON", "TEXT", "G", "DEFS"].includes(el.tagName)) continue;
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "outlineColor"]) {
        const v = cs[prop];
        if (v === "rgba(0, 0, 0, 0)" || v === "transparent") continue;
        const key = `${label(el)}|${prop}|${v}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const mm = String(v).match(/rgba?\(([^)]+)\)/);
        if (!mm) continue;
        const pp = mm[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        const c = { r: pp[0], g: pp[1], b: pp[2], a: pp.length > 3 ? pp[3] : 1 };
        if (c.a <= 0.001) continue;
        if (!inPalette(c)) paletteViolations.push({ el: label(el), prop, value: v });
      }
    }

    const cards = [...root.querySelectorAll("[data-dstart-card]")].map((el) => {
      const frame = el.querySelector(".dstart__frame");
      const img = el.querySelector("img");
      const title = el.querySelector(".dstart__label");
      const r = el.getBoundingClientRect();
      const fr = frame.getBoundingClientRect();
      const tr = title.getBoundingClientRect();
      const fcs = getComputedStyle(frame);
      const ics = getComputedStyle(img);
      return {
        id: el.getAttribute("data-dstart-card"),
        href: el.getAttribute("href"),
        title: title.textContent.trim(),
        active: el.classList.contains("is-active"),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        frameW: Math.round(fr.width * 10) / 10,
        frameH: Math.round(fr.height * 10) / 10,
        frameTop: Math.round(fr.top * 10) / 10,
        frameLeft: Math.round(fr.left * 10) / 10,
        border: fcs.borderTopWidth,
        borderColor: fcs.borderTopColor,
        filter: ics.filter,
        titleColor: getComputedStyle(title).color,
        titleFont: parseFloat(getComputedStyle(title).fontSize),
        labelInFrame: tr.left >= fr.left - 1 && tr.right <= fr.right + 1 && tr.top >= fr.top - 1 && tr.bottom <= fr.bottom + 1,
        src: img.getAttribute("src"),
        natural: [img.naturalWidth, img.naturalHeight],
      };
    });

    const rootEl = document.documentElement;
    const heroImg = root.querySelector(".dstart__bgimg");
    const art = root.querySelector(".dstart__art")?.getBoundingClientRect();
    const hero = root.querySelector(".dstart__hero")?.getBoundingClientRect();
    const copy = root.querySelector(".dstart__copy")?.getBoundingClientRect();
    const outside = [...root.querySelectorAll("*")]
      .filter((el) => {
        if (!visible(el)) return false;
        if (el.closest('.dstart *[aria-hidden="true"], .dstart__art')) return false;
        const r = el.getBoundingClientRect();
        return r.right > innerWidth + 0.5 || r.left < -0.5 || r.bottom > innerHeight + 0.5 || r.top < -0.5;
      })
      .map((el) => ({ el: label(el), rect: el.getBoundingClientRect().toJSON() }));

    return {
      viewport: { w: innerWidth, h: innerHeight },
      scroll: {
        docScrollW: rootEl.scrollWidth,
        bodyScrollW: document.body.scrollWidth,
        clientW: rootEl.clientWidth,
        scrollH: rootEl.scrollHeight,
        clientH: rootEl.clientHeight,
        canScrollX: rootEl.scrollWidth > rootEl.clientWidth + 1,
        canScrollY: rootEl.scrollHeight > rootEl.clientHeight + 1,
      },
      outside,
      texts,
      probes,
      targets,
      paletteViolations,
      cards,
      heroImg: heroImg
        ? {
            src: heroImg.getAttribute("src"),
            natural: [heroImg.naturalWidth, heroImg.naturalHeight],
            filter: getComputedStyle(heroImg).filter,
            complete: heroImg.complete,
          }
        : null,
      art: art ? { x: Math.round(art.x), y: Math.round(art.y), w: Math.round(art.width), h: Math.round(art.height), right: Math.round(art.right), bottom: Math.round(art.bottom) } : null,
      hero: hero ? { x: Math.round(hero.x), y: Math.round(hero.y), w: Math.round(hero.width), h: Math.round(hero.height), right: Math.round(hero.right) } : null,
      copy: copy ? { x: Math.round(copy.x), y: Math.round(copy.y), w: Math.round(copy.width), h: Math.round(copy.height), right: Math.round(copy.right), bottom: Math.round(copy.bottom) } : null,
      handyHidden: getComputedStyle(document.querySelector(".hstart")).display === "none",
      hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
      kbdHints: root.querySelectorAll("kbd").length,
      activeSlug: root.querySelector(".dstart__card.is-active")?.getAttribute("data-dstart-card") ?? null,
      focusSlug: document.activeElement?.getAttribute?.("data-dstart-card") ?? null,
    };
  });

  const shotPath = `${OUT}/${outName}.png`;
  await page.screenshot({ path: shotPath });

  const hideTag = await page.addStyleTag({
    content: `.dstart__brand, .dstart__clock, .dstart__date, .dstart__title, .dstart__status, .dstart__pill, .dstart__label { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; }`,
  });
  await page.waitForTimeout(120);
  const bgPath = `/tmp/rechner-start-bg-${outName}.png`;
  await page.screenshot({ path: bgPath });
  await hideTag.evaluate((el) => el.remove());
  await page.waitForTimeout(80);

  const probeContrast = [];
  for (const probe of data.probes) {
    const fg = parseRgb(probe.color);
    if (!fg) continue;
    const vw = data.viewport.w;
    const vh = data.viewport.h;
    const x = Math.max(0, Math.floor(probe.rect.x));
    const y = Math.max(0, Math.floor(probe.rect.y));
    const w = Math.min(vw - x, Math.ceil(probe.rect.w));
    const h = Math.min(vh - y, Math.ceil(probe.rect.h));
    if (w < 1 || h < 1) continue;
    const res = spawnSync(
      FFMPEG,
      ["-v", "error", "-i", bgPath, "-vf", `crop=${w}:${h}:${x}:${y}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
      { maxBuffer: 128 * 1024 * 1024 },
    );
    if (res.status !== 0) {
      probeContrast.push({ ...probe, error: String(res.stderr).slice(0, 160) });
      continue;
    }
    const buf = res.stdout;
    let worst = Infinity;
    let worstRgb = null;
    for (let i = 0; i + 2 < buf.length; i += 3) {
      const bg = [buf[i], buf[i + 1], buf[i + 2]];
      const ratio = contrast([fg.r, fg.g, fg.b], bg);
      if (ratio < worst) {
        worst = ratio;
        worstRgb = bg;
      }
    }
    probeContrast.push({
      el: probe.el,
      text: probe.text,
      color: probe.color,
      rect: { x, y, w, h },
      worstBg: worstRgb,
      contrast: Math.round(worst * 100) / 100,
    });
  }
  return { ...data, probeContrast, screenshot: shotPath };
}

async function warteAufPfad(page, pfad, ms = 15000) {
  const ende = Date.now() + ms;
  while (Date.now() < ende) {
    try {
      if (new URL(page.url()).pathname === pfad) return true;
    } catch {
      /* ignore */
    }
    await page.waitForTimeout(120);
  }
  return false;
}

const LAUNCH_ENV = {
  ...process.env,
  LD_LIBRARY_PATH: "/tmp/playlibs/usr/lib/x86_64-linux-gnu:/tmp/playlibs/lib",
  FONTCONFIG_FILE: "/tmp/hb-start-fonts/fonts.conf",
};
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], env: LAUNCH_ENV };

async function checkViewport(browser, width, height) {
  const name = `${width}x${height}`;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await login(page);
  const result = { ...(await measure(page, `start-${name}`)), viewportName: name, errors };

  // Maus erst auf neutralen Punkt, dann über eine mittlere Karte (Hover).
  await page.mouse.move(4, 4);
  await page.waitForTimeout(120);
  await page.hover('[data-dstart-card="haus"]');
  await page.waitForTimeout(350);
  const hover = await page.evaluate(() => ({
    active: document.querySelector(".dstart__card.is-active")?.getAttribute("data-dstart-card") ?? null,
    focused: document.activeElement?.getAttribute?.("data-dstart-card") ?? null,
    activeBorder: getComputedStyle(document.querySelector(".dstart__card.is-active .dstart__frame")).borderTopColor,
    activeBorderW: getComputedStyle(document.querySelector(".dstart__card.is-active .dstart__frame")).borderTopWidth,
  }));
  result.hover = hover;
  await page.screenshot({ path: `${OUT}/start-${name}-haus.png` });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(200);

  // Tastatur: Pfeile mit Umlauf, Fokus folgt, Enter öffnet.
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-dstart]");
  await page.waitForTimeout(300);
  const fokus = () =>
    page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-dstart-card") ?? null,
      aktiv: document.querySelector(".dstart__card.is-active")?.getAttribute("data-dstart-card") ?? null,
    }));
  const schritte = [];
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(90);
    const s = await fokus();
    const erwartet = CARDS[i % CARDS.length].slug;
    schritte.push({ taste: "ArrowRight", erwartet, ist: s.slug, ok: s.slug === erwartet && s.aktiv === erwartet });
  }
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(90);
  const links = await fokus();
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(90);
  const hoch = await fokus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(90);
  const runter = await fokus();
  result.keyboard = {
    schritte: schritte.map((s) => `${s.taste}->${s.ist}${s.ok ? "" : "!"}`),
    links: links.slug,
    hoch: hoch.slug,
    runter: runter.slug,
    ok:
      schritte.every((s) => s.ok) &&
      links.slug === "spiele" &&
      links.aktiv === "spiele" &&
      hoch.slug === "tv" &&
      hoch.aktiv === "tv" &&
      runter.slug === "spiele" &&
      runter.aktiv === "spiele",
  };

  // Enter öffnet jede Karte (eigener Kontext je Karte).
  result.enter = [];
  for (let i = 0; i < CARDS.length; i++) {
    const k = CARDS[i];
    const eb = await browser.newContext({ viewport: { width, height }, locale: "de-DE" });
    const p = await eb.newPage();
    let ist = "";
    let ok = false;
    try {
      await login(p);
      await p.waitForTimeout(250);
      for (let n = 0; n < i; n++) {
        await p.keyboard.press("ArrowRight");
        await p.waitForTimeout(90);
      }
      await p.keyboard.press("Enter");
      if (i === 0) {
        await p.waitForTimeout(800);
        ist = new URL(p.url()).pathname;
        ok = ist === k.href && (await p.$("[data-dstart]")) !== null;
      } else {
        ok = await warteAufPfad(p, k.href);
        ist = new URL(p.url()).pathname;
        ok = ok && ist === k.href;
      }
    } catch {
      try {
        ist = new URL(p.url()).pathname;
      } catch {
        ist = "?";
      }
      ok = false;
    }
    result.enter.push({ karte: k.slug, ziel: k.href, ist, ok });
    await eb.close().catch(() => {});
  }

  // Klick öffnet jede Karte.
  result.klick = [];
  for (const k of CARDS) {
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-dstart]");
    await page.waitForTimeout(250);
    let ist = "";
    let ok = false;
    try {
      await page.click(`[data-dstart-card="${k.slug}"]`);
      if (k.href === "/") {
        await page.waitForTimeout(700);
        ist = new URL(page.url()).pathname;
        ok = ist === k.href && (await page.$("[data-dstart]")) !== null;
      } else {
        await page.waitForURL((u) => u.pathname === k.href, { timeout: 15000 });
        ist = new URL(page.url()).pathname;
        ok = ist === k.href;
      }
    } catch {
      try {
        ist = new URL(page.url()).pathname;
      } catch {
        ist = "?";
      }
      ok = false;
    }
    result.klick.push({ karte: k.slug, ziel: k.href, ist, ok });
  }

  await context.close();
  return result;
}

async function checkReducedMotion(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
    locale: "de-DE",
  });
  const page = await context.newPage();
  await login(page);
  await page.waitForTimeout(300);
  const motion = await page.evaluate(() => {
    const one = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      return {
        transitionDuration: cs.transitionDuration,
        animationDuration: cs.animationDuration,
        animationName: cs.animationName,
      };
    };
    return {
      card: one(".dstart__card"),
      frame: one(".dstart__frame"),
      img: one(".dstart__img"),
      label: one(".dstart__label"),
      runningAnimations: (document.getAnimations?.() ?? []).filter((a) => a.playState === "running").length,
    };
  });
  await context.close();
  return motion;
}

async function checkMobile(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "de-DE",
  });
  const page = await context.newPage();
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-firstvisit="open"], [data-person-id="nico"]', { timeout: 15000 });
  if (await page.$('[data-firstvisit="open"]')) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(200);
  }
  await page.waitForSelector('[data-person-id="nico"]', { timeout: 15000 });
  await page.click('[data-person-id="nico"]');
  await page.waitForSelector('[data-login-step="code"]');
  for (const digit of CODE) {
    await page.click(`button[aria-label="Ziffer ${digit}"]`);
  }
  await Promise.all([
    page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 20000 }),
    page.click("button.login__key--go"),
  ]);
  await page.waitForLoadState("networkidle");
  await zurStartseite(page);
  await page.waitForSelector("[data-hstart]", { timeout: 15000 });
  const welcome = await page.$('[data-firstvisit="open"]');
  if (welcome) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(400);
  const data = await page.evaluate(() => {
    const rootEl = document.documentElement;
    const h = document.querySelector(".hstart");
    const d = document.querySelector(".dstart");
    return {
      handyDisplay: getComputedStyle(h).display,
      handyVisible: h.getBoundingClientRect().height > 100,
      desktopDisplay: getComputedStyle(d).display,
      desktopVisible: d.getBoundingClientRect().height > 100,
      scrollW: rootEl.scrollWidth,
      clientW: rootEl.clientWidth,
      cards: document.querySelectorAll("[data-hstart-card]").length,
    };
  });
  await page.screenshot({ path: `${OUT}/start-390x844-handy.png` });
  await context.close();
  return data;
}

const browser = await chromium.launch(LAUNCH);
const results = [];
let reduced = null;
let mobile = null;
try {
  results.push(await checkViewport(browser, 1440, 900));
  results.push(await checkViewport(browser, 1280, 800));
  reduced = await checkReducedMotion(browser);
  mobile = await checkMobile(browser);
} finally {
  await browser.close();
}
fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify({ results, reduced, mobile }, null, 2));

let failed = 0;
const report = { ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
};

for (const r of results) {
  const minFont = Math.min(...r.texts.map((t) => t.font));
  const fontBad = r.texts.filter((t) => t.font < 16);
  const minTargetW = Math.min(...r.targets.map((t) => t.w));
  const minTargetH = Math.min(...r.targets.map((t) => t.h));
  const targetBad = r.targets.filter((t) => t.w < 44 || t.h < 44);
  const minContrast = Math.min(...r.probeContrast.filter((p) => typeof p.contrast === "number").map((p) => p.contrast));
  const contrastBad = r.probeContrast.filter((p) => typeof p.contrast === "number" && p.contrast < 4.5);
  const contrastErr = r.probeContrast.filter((p) => p.error);
  const inactive = r.cards.filter((c) => !c.active);
  const active = r.cards.find((c) => c.active);
  const checks = {
    statusUndHandyAus: r.errors.length === 0 && r.handyHidden,
    karten: r.cards.length === 5 && CARDS.every((k, i) => r.cards[i].id === k.slug && r.cards[i].title === k.titel && r.cards[i].src === k.art && r.cards[i].natural[0] > 0),
    startAktiv: r.activeSlug === "heute",
    aktiveKarteHell: !!active && active.border === "2px" && active.borderColor === "rgb(201, 162, 39)" && /brightness\(1\)/.test(active.filter),
    restAbgedunkelt: inactive.every((c) => /brightness\(0\.5\)/.test(c.filter) && c.borderColor !== "rgb(201, 162, 39)"),
    namenImBild: r.cards.every((c) => c.labelInFrame && c.titleColor === "rgb(201, 162, 39)"),
    hoverWechselt: r.hover.active === "haus" && r.hover.activeBorder === "rgb(201, 162, 39)" && r.hover.activeBorderW === "2px",
    tastatur: r.keyboard.ok,
    enter: r.enter.every((e) => e.ok),
    klick: r.klick.every((e) => e.ok),
    hintergrundRechts: !!r.heroImg && r.heroImg.src === "/art/keyart/start/heute.jpg" && r.heroImg.complete && r.heroImg.natural[0] > 0 && r.art.w > r.hero.w && r.art.x > r.hero.x && r.art.right <= r.scroll.clientW && r.art.bottom <= r.scroll.clientH,
    keinUeberlauf: r.scroll.docScrollW <= r.scroll.clientW + 1 && !r.scroll.canScrollX && !r.scroll.canScrollY && r.scroll.bodyScrollW <= r.scroll.clientW && r.outside.length === 0,
    schrift16: minFont >= 16 && fontBad.length === 0,
    ziele44: minTargetW >= 44 && minTargetH >= 44 && targetBad.length === 0,
    kontrast45: contrastBad.length === 0 && contrastErr.length === 0 && minContrast >= 4.5,
    palette: r.paletteViolations.length === 0,
    keineEmojis: !r.hasEmoji,
    keineTastenkuerzel: r.kbdHints === 0,
  };
  const bad = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
  if (bad.length) {
    failed++;
    for (const k of bad) fail(`${r.viewportName}-${k}`, { checks, cards: r.cards, outside: r.outside.slice(0, 3) });
  }
  console.log(`\n=== ${r.viewportName} ===`);
  console.log("errors:", r.errors);
  console.log("checks:", JSON.stringify(checks));
  console.log("bad:", JSON.stringify(bad));
  console.log("scroll:", JSON.stringify(r.scroll), "outside:", r.outside.length);
  console.log("min font:", minFont, "bad:", fontBad.length);
  console.log("targets min w/h:", minTargetW, minTargetH, "bad:", targetBad.length);
  console.log("min contrast:", minContrast, "probes:", r.probeContrast.length, "bad:", contrastBad.length);
  console.log("contrast probes:", JSON.stringify(r.probeContrast.map((p) => ({ el: p.el, text: p.text, c: p.contrast, bg: p.worstBg }))));
  console.log("palette violations:", r.paletteViolations.length, JSON.stringify(r.paletteViolations.slice(0, 4)));
  console.log("art:", JSON.stringify(r.art), "hero:", JSON.stringify(r.hero), "copy:", JSON.stringify(r.copy));
  console.log("cards:", JSON.stringify(r.cards));
  console.log("hover:", JSON.stringify(r.hover));
  console.log("keyboard:", JSON.stringify(r.keyboard));
  console.log("enter:", JSON.stringify(r.enter));
  console.log("klick:", JSON.stringify(r.klick));
}

const reducedOk =
  !!reduced &&
  [reduced.card, reduced.frame, reduced.img, reduced.label].every(
    (x) => x && x.transitionDuration.split(",").every((d) => parseFloat(d) === 0),
  ) &&
  reduced.runningAnimations === 0;
const mobileOk =
  !!mobile && mobile.handyDisplay !== "none" && mobile.handyVisible && mobile.desktopDisplay === "none" && !mobile.desktopVisible && mobile.scrollW <= mobile.clientW + 1;
console.log("\n=== reduziert ===", JSON.stringify(reduced), "ok:", reducedOk);
console.log("=== Handy 390x844 ===", JSON.stringify(mobile), "ok:", mobileOk);
if (!reducedOk) {
  failed++;
  fail("reduzierteBewegung", reduced);
}
if (!mobileOk) {
  failed++;
  fail("handySchmal", mobile);
}
if (failed) process.exitCode = 1;
