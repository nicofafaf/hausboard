import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3099";
const OUT = "screenshots/runde-handy-start";
const FFMPEG = process.env.FFMPEG ?? "/opt/freebuff/ffmpeg/b6.1.1/ffmpeg";
fs.mkdirSync(OUT, { recursive: true });

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const CODE = "00222";
const EXPECT = {
  heute: "/",
  essen: "/essen",
  haus: "/haus",
  tv: "/fernbedienung",
  spiele: "/bereich/spiele",
};

function parseRgb(value) {
  const m = String(value).match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
  if (p.length < 3) return null;
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
function inPalette(c) {
  if (!c) return true;
  if (c.a === 0) return true;
  return PALETTE.some(([r, g, b]) => r === c.r && g === c.g && b === c.b);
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
  await page.waitForSelector("[data-hstart]", { timeout: 15000 });
  const welcome = await page.$('[data-firstvisit="open"]');
  if (welcome) {
    await page.click(".firstvisit__action");
    await page.waitForTimeout(200);
  }
}

async function measure(page, outName) {
  await page.waitForTimeout(300);
  const data = await page.evaluate(() => {
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const label = (el) => el.tagName.toLowerCase() + (typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");

    // Text nodes: font size and color.
    const texts = [];
    const walker = document.createTreeWalker(document.querySelector(".hstart"), NodeFilter.SHOW_TEXT);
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
      texts.push({
        el: label(el),
        text: t.slice(0, 60),
        font: parseFloat(cs.fontSize),
        color: cs.color,
        rect: { x: rr.x, y: rr.y, w: rr.width, h: rr.height },
      });
    }

    // Contrast probes: one per main text class, all title2s.
    const probes = [];
    const probeSelectors = [
      ".hstart__brand",
      ".hstart__clock",
      ".hstart__date",
      ".hstart__title",
      ".hstart__status",
      ".hstart__pill",
      ".hstart__label",
      ".hstart__navbtn",
    ];
    for (const sel of probeSelectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        // Nur die Textfläche aufspannen: Messing-Raute und runde Ecken zählen nicht zum Grund.
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        let tn;
        while ((tn = walker.nextNode())) {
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
        probes.push({ el: label(el), text: (el.textContent || "").trim().slice(0, 40), color: cs.color, rect: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } });
      }
    }

    // Targets.
    const targets = [];
    for (const el of document.querySelectorAll('a[href],button,input,select,textarea,[role="button"],[tabindex="0"]')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      targets.push({
        el: label(el),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        text: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
      });
    }

    // Palette violations on HTML elements.
    const paletteViolations = [];
    const seen = new Set();
    for (const el of document.querySelectorAll(".hstart *")) {
      if (!visible(el)) continue;
      if (["IMG", "SVG", "PATH", "CIRCLE", "RECT", "LINE", "POLYLINE", "POLYGON", "TEXT", "G", "DEFS"].includes(el.tagName)) continue;
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "outlineColor"]) {
        const v = cs[prop];
        const key = `${label(el)}|${prop}|${v}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = (() => {
          const m = String(v).match(/rgba?\(([^)]+)\)/);
          if (!m) return null;
          const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
          return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
        })();
        if (!c) continue;
        if (c.a === 0) continue;
        const ok = PALETTE_SOME(c);
        if (!ok) paletteViolations.push({ el: label(el), prop, value: v });
      }
    }
    function PALETTE_SOME(c) {
      const pal = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
      return pal.some(([r, g, b]) => r === c.r && g === c.g && b === c.b);
    }

    const cards = [...document.querySelectorAll("[data-hstart-card]")].map((el) => {
      const li = el.closest("li");
      const frame = el.querySelector(".hstart__frame");
      const img = el.querySelector("img");
      const title = el.querySelector(".hstart__label");
      const r = el.getBoundingClientRect();
      const fr = frame.getBoundingClientRect();
      const ir = img.getBoundingClientRect();
      const tr = title.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const fcs = getComputedStyle(frame);
      const ics = getComputedStyle(img);
      return {
        id: el.getAttribute("data-hstart-card"),
        href: el.getAttribute("href"),
        title: title.textContent.trim(),
        active: el.classList.contains("is-active"),
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        frameW: Math.round(fr.width * 10) / 10,
        frameH: Math.round(fr.height * 10) / 10,
        imgW: Math.round(ir.width),
        border: fcs.borderTopWidth,
        borderColor: fcs.borderTopColor,
        filter: ics.filter,
        titleColor: getComputedStyle(title).color,
        titleFont: parseFloat(getComputedStyle(title).fontSize),
        labelInFrame: tr.left >= fr.left - 1 && tr.right <= fr.right + 1 && tr.top >= fr.top - 1 && tr.bottom <= fr.bottom + 1,
        labelBottomGap: Math.round((fr.bottom - tr.bottom) * 10) / 10,
        frameTop: Math.round(fr.top * 10) / 10,
        frameLeft: Math.round(fr.left * 10) / 10,
        src: img.getAttribute("src"),
        natural: [img.naturalWidth, img.naturalHeight],
      };
    });

    const root = document.documentElement;
    const hero = document.querySelector(".hstart__bgimg");
    const heroRect = hero.getBoundingClientRect();
    return {
      viewport: { w: innerWidth, h: innerHeight },
      scroll: {
        docScrollW: root.scrollWidth,
        bodyScrollW: document.body.scrollWidth,
        clientW: root.clientWidth,
        scrollH: root.scrollHeight,
        clientH: root.clientHeight,
        maxScrollX: root.scrollWidth - root.clientWidth,
        canScrollX: root.scrollWidth > root.clientWidth + 1,
      },
      horizontalOverflow: [...document.querySelectorAll(".hstart *")]
        .filter((el) => {
          if (!visible(el)) return false;
          const r = el.getBoundingClientRect();
          return r.right > innerWidth + 0.5 || r.left < -0.5;
        })
        .map((el) => ({ el: label(el), left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right) })),
      texts,
      probes,
      targets,
      paletteViolations,
      cards,
      hero: { src: hero.getAttribute("src"), natural: [hero.naturalWidth, hero.naturalHeight], w: Math.round(heroRect.width), h: Math.round(heroRect.height) },
      nav: [...document.querySelectorAll(".hstart__navbtn")].map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) };
      }),
    };
  });

  // Screenshot with text hidden to sample actual background luminance under each probe.
  const shotPath = `${OUT}/${outName}.png`;
  const fullPath = `${OUT}/${outName}-full.png`;
  await page.screenshot({ path: shotPath });
  await page.screenshot({ path: fullPath, fullPage: true });

  await page.addStyleTag({ content: `.hstart, .hstart * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important; }` });
  await page.waitForTimeout(100);
  const bgPath = `/tmp/hb-start-bg-${outName}.png`;
  await page.screenshot({ path: bgPath });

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
      { maxBuffer: 64 * 1024 * 1024 },
    );
    if (res.status !== 0) {
      probeContrast.push({ ...probe, error: String(res.stderr).slice(0, 120) });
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

async function checkViewport(browser, width, height, reducedMotion) {
  const name = `${width}x${height}${reducedMotion ? "-reduziert" : ""}`;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    reducedMotion: reducedMotion ? "reduce" : "no-preference",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await login(page);
  const result = { ...(await measure(page, `start-${name}`)), viewport: name, errors };

  if (reducedMotion) {
    result.motion = await page.evaluate(() => {
      const one = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { transitionDuration: cs.transitionDuration, animationDuration: cs.animationDuration, animationName: cs.animationName };
      };
      const anims = document.getAnimations ? document.getAnimations().filter((a) => a.playState === "running").length : 0;
      return {
        frame: one(".hstart__frame"),
        img: one(".hstart__img"),
        navbtn: one(".hstart__navbtn"),
        label: one(".hstart__label"),
        runningAnimations: anims,
      };
    });
  } else {
    // Tap each card and verify the route.
    result.navigation = [];
    for (const id of Object.keys(EXPECT)) {
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      await page.waitForSelector("[data-hstart]");
      const card = page.locator(`[data-hstart-card="${id}"]`);
      await card.scrollIntoViewIfNeeded();
      if (id === "heute") {
        await card.tap();
        await page.waitForTimeout(700);
      } else {
        await Promise.all([
          page.waitForURL((u) => new URL(u).pathname === EXPECT[id], { timeout: 15000 }),
          card.tap(),
        ]);
        await page.waitForLoadState("domcontentloaded");
      }
      result.navigation.push({ id, expected: EXPECT[id], actual: new URL(page.url()).pathname, ok: new URL(page.url()).pathname === EXPECT[id] });
    }

    // Bottom nav: Start returns to /, Zurück goes back.
    await page.goto(BASE + "/essen", { waitUntil: "domcontentloaded" });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector("[data-hstart]");
    await page.locator(".hstart__navbtn--start").tap();
    await page.waitForTimeout(400);
    result.bottomNavStart = new URL(page.url()).pathname;
    await page.goto(BASE + "/haus", { waitUntil: "networkidle" });
    await page.goto(BASE + "/essen", { waitUntil: "domcontentloaded" });
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    await page.waitForSelector("[data-hstart]");
    const beforeBack = new URL(page.url()).pathname;
    await page.locator(".hstart__navbtn--back").tap();
    await page.waitForTimeout(500);
    result.bottomNavBack = { before: beforeBack, after: new URL(page.url()).pathname };
  }

  await context.close();
  return result;
}

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
  env: {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/playlibs/usr/lib/x86_64-linux-gnu:/tmp/playlibs/lib",
    FONTCONFIG_FILE: "/tmp/hb-start-fonts/fonts.conf",
  },
});
const results = [];
try {
  results.push(await checkViewport(browser, 390, 844, false));
  results.push(await checkViewport(browser, 360, 800, false));
  results.push(await checkViewport(browser, 390, 844, true));
} finally {
  await browser.close();
}
fs.writeFileSync(`${OUT}/messwerte.json`, JSON.stringify(results, null, 2));
let failed = 0;

for (const r of results) {
  const minFont = Math.min(...r.texts.map((t) => t.font));
  const fontBad = r.texts.filter((t) => t.font < 16);
  const minTargetW = Math.min(...r.targets.map((t) => t.w));
  const minTargetH = Math.min(...r.targets.map((t) => t.h));
  const targetBad = r.targets.filter((t) => t.w < 44 || t.h < 44);
  const minContrast = Math.min(...r.probeContrast.filter((p) => typeof p.contrast === "number").map((p) => p.contrast));
  const contrastBad = r.probeContrast.filter((p) => p.contrast < 4.5);
  console.log(`\n=== ${r.viewport} ===`);
  console.log("errors:", r.errors);
  console.log("scroll:", JSON.stringify(r.scroll));
  console.log("overflow elements:", r.horizontalOverflow.length, JSON.stringify(r.horizontalOverflow.slice(0, 5)));
  console.log("min font:", minFont, "bad(<16):", fontBad.length, JSON.stringify(fontBad.slice(0, 5)));
  console.log("targets min w/h:", minTargetW, minTargetH, "bad(<44):", targetBad.length, JSON.stringify(targetBad.slice(0, 5)));
  console.log("min contrast:", minContrast, "bad(<4.5):", contrastBad.length, JSON.stringify(contrastBad.slice(0, 5)));
  console.log("palette violations:", r.paletteViolations.length, JSON.stringify(r.paletteViolations.slice(0, 5)));
  console.log("cards:", JSON.stringify(r.cards));
  console.log("hero:", JSON.stringify(r.hero));
  console.log("nav:", JSON.stringify(r.nav));
  if (r.navigation) console.log("navigation:", JSON.stringify(r.navigation));
  if (r.bottomNavStart !== undefined) console.log("bottomNavStart:", r.bottomNavStart, "bottomNavBack:", JSON.stringify(r.bottomNavBack));
  if (r.motion) console.log("motion:", JSON.stringify(r.motion));
  console.log("contrast probes:", JSON.stringify(r.probeContrast.map((p) => ({ el: p.el, text: p.text, c: p.contrast, bg: p.worstBg }))));
  const minCardW = Math.min(...r.cards.map((c) => c.w));
  const tops = r.cards.map((c) => c.frameTop).sort((x, y) => x - y);
  const rows = tops.reduce((n, top, i) => (i === 0 || top - tops[i - 1] > 30 ? n + 1 : n), 0);
  const labelOutside = r.cards.filter((c) => !c.labelInFrame);
  const inactive = r.cards.filter((c) => !c.active);
  const brightBad = inactive.filter((c) => !/brightness\(0\.5[0-9]*\)/.test(c.filter) && !/brightness\(0\.6\)/.test(c.filter));
  const activeBad = r.cards.filter((c) => c.active && (c.border !== "2px" || c.borderColor !== "rgb(201, 162, 39)" || !/brightness\(1\)/.test(c.filter)));
  const nameColorBad = r.cards.filter((c) => c.titleColor !== "rgb(201, 162, 39)");
  const checks = {
    cardWidthMin96: minCardW >= 96,
    cardWidth390Min105: r.viewport.startsWith("390") ? minCardW >= 105 : true,
    labelInsideFrame: labelOutside.length === 0,
    inactiveAbout55: brightBad.length === 0 && inactive.every((c) => !c.active),
    activeBigBrightBrass: activeBad.length === 0,
    nameBrass: nameColorBad.length === 0,
  };
  const bad = Object.entries(checks).filter(([, ok]) => !ok).map(([k]) => k);
  if (bad.length) failed++;
  console.log("card layout:", JSON.stringify({ rows, minCardW, checks, bad }));
}
if (failed) process.exitCode = 1;
