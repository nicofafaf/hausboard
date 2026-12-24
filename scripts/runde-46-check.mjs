#!/usr/bin/env node
/**
 * Runde 46 – FamilieParty auf Paletten, Marke, Figuren und HausBoard-Bausteine.
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-46-check.mjs
 *
 * Fälle: alle FamilieParty-Seiten 200, Altfarben 0, Verläufe 0, Glas 0,
 * Marke vorhanden, 3 Figuren mit eigener Palettenfarbe, TV 28/56 px,
 * Handy 16/44 px, Kontrast ≥ 4,5:1, kein Scrollen am TV, Reduced Motion,
 * keine Fremd-URLs. Schreibt Screenshots und messung.json nach
 * screenshots/runde-46/.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-46";
fs.mkdirSync(OUT, { recursive: true });

const PALETTE = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];
const RGB_OK = new Set(["11,13,16", "201,162,39", "242,239,233", "154,163,173"]);
const FIGUREN = [
  { id: "nico", color: "#c9a227", detail: "brille" },
  { id: "selina", color: "#f2efe9", detail: "haarband" },
  { id: "lukas", color: "#9aa3ad", detail: "kopfhoerer" },
];

const failures = [];
const cases = {};
const report = { base: BASE, faelle: {}, seiten: [], figuren: null, bewegung: {}, quellen: {}, screenshots: [], failures };
function setCase(name, ok, detail) {
  cases[name] = { ok: Boolean(ok), detail };
  if (!ok) failures.push(`${name}: ${JSON.stringify(detail).slice(0, 600)}`);
  console.log(`${ok ? "OK  " : "FAIL"} ${name} ${JSON.stringify(detail).slice(0, 260)}`);
}
function globFiles(dir, ext) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...globFiles(p, ext));
    else if (p.endsWith(ext)) out.push(p);
  }
  return out;
}

/* ---------- 1. Quellen: Farben, Verläufe, Glas, Marke, Figuren ------------ */
const cssFiles = [
  "app/familieparty.css",
  "app/familieparty/brett/brett.css",
  "app/tv/familieparty/familieparty-tv.css",
  "app/tv/spiele/spiele.css",
  ...globFiles("components/familieparty", ".css"),
];
const tsxFiles = [
  ...globFiles("app/familieparty", ".tsx"),
  "app/tv/familieparty/page.tsx",
  "app/tv/spiele/page.tsx",
  ...globFiles("components/familieparty", ".tsx"),
];

const altFarben = [];
let gradients = 0;
let glas = 0;
for (const f of cssFiles) {
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const h = m[0].toLowerCase();
    const norm = h.length === 4 ? "#" + [...h.slice(1)].map((c) => c + c).join("") : h.slice(0, 7);
    if (h.length !== 7 && h.length !== 4) continue;
    if (!PALETTE.includes(norm)) altFarben.push(`${f}:${h}`);
  }
  for (const m of s.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    if (!RGB_OK.has(`${m[1]},${m[2]},${m[3]}`)) altFarben.push(`${f}:${m[0]}`);
  }
  gradients += (s.match(/(?:repeating-)?(?:linear|radial|conic)-gradient/g) ?? []).length;
  glas += (s.match(/backdrop-filter\s*:\s*(?!none)|filter\s*:\s*blur\(|\bglass\b/g) ?? []).length;
}
for (const f of tsxFiles) {
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
    if (!PALETTE.includes(m[0].toLowerCase())) altFarben.push(`${f}:${m[0]}`);
  }
  gradients += (s.match(/(?:linear|radial)-gradient/g) ?? []).length;
  glas += (s.match(/backdrop-filter|filter:\s*["']?blur\(/g) ?? []).length;
}
setCase("altfarben-0", altFarben.length === 0, { anzahl: altFarben.length, beispiele: altFarben.slice(0, 8) });
setCase("verlaeufe-0", gradients === 0, { anzahl: gradients });
setCase("glas-0", glas === 0, { anzahl: glas });

const brettSrc = fs.readFileSync("components/familieparty/brett3d/BrettScene.tsx", "utf8");
const bauSrc = fs.readFileSync("components/familieparty/brett3d/brett-gebaut.ts", "utf8");
const figurSrc = fs.readFileSync("components/familieparty/FpFigur.tsx", "utf8");
const figurenQuelle = {
  hausFiguren: fs.readFileSync("lib/haus/licht.ts", "utf8").includes("HAUS_FIGUREN"),
  brettFarben: brettSrc.includes("HAUS_FIGUREN.map") && FIGUREN.every((f) => f.color && brettSrc.includes("HAUS_FIGUREN")),
  brettDetails: FIGUREN.every((f) => bauSrc.includes(`"${f.color}"`)) && bauSrc.includes("Brille") && bauSrc.includes("Haarband") && bauSrc.includes("Kopfhörer"),
  svgFigur: FIGUREN.every((f) => figurSrc.includes(f.detail)) && figurSrc.includes("HAUS_FIGUREN") && figurSrc.includes("data-fp-figur-farbe"),
  eingebaut: ["FamiliePartyTv.tsx", "stage/FamiliePartyStage.tsx", "HandkartenLeiste.tsx", "tvstage/FlagshipStage.tsx"].every((p) =>
    fs.readFileSync(`components/familieparty/${p}`, "utf8").includes("FpFigur"),
  ),
};
setCase("figuren-3", Object.values(figurenQuelle).every(Boolean), figurenQuelle);

const globalCss = fs.readFileSync("app/familieparty.css", "utf8");
const reducedGlobal = /@media \(prefers-reduced-motion: reduce\)/.test(globalCss) && /animation:\s*none\s*!important/.test(globalCss) && /transition:\s*none\s*!important/.test(globalCss);
setCase("reduced-motion-quelle", reducedGlobal, { regel: "app/familieparty.css: @media (prefers-reduced-motion: reduce) * { animation/transition none }" });

/* ---------- 2. Browser-Ansichten ----------------------------------------- */
const browser = await chromium.launch({ headless: true });
const PHONE = { width: 390, height: 844 };
const TV = { width: 1920, height: 1080 };
const state = (p) => (p && fs.existsSync(p) ? p : undefined);
async function newContext(viewport, statePath, reduced = false) {
  return browser.newContext({ viewport, storageState: state(statePath), reducedMotion: reduced ? "reduce" : "no-preference" });
}

const phoneRoutes = ["/familieparty", "/familieparty/brett", "/familieparty/spiel"];
const tvRoutes = ["/tv/familieparty", "/tv/spiele", "/familieparty/spiel/sofort"];

async function inspect(page) {
  return page.evaluate(() => {
    const parse = (v) => {
      const m = String(v).match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?/);
      return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] } : null;
    };
    const lum = (c) => {
      const f = (x) => {
        const y = x / 255;
        return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const over = (top, bottom) => {
      const a = top.a + bottom.a * (1 - top.a);
      if (a === 0) return { r: 0, g: 0, b: 0, a: 1 };
      return {
        r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
        g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
        b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
        a,
      };
    };
    const bgOf = (el) => {
      const layers = [];
      let img = false;
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage && cs.backgroundImage !== "none") img = true;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0) layers.push(c);
        if (c && c.a >= 0.999) break;
      }
      let base = { r: 11, g: 13, b: 16, a: 1 };
      for (let i = layers.length - 1; i >= 0; i -= 1) base = over(layers[i], base);
      return { bg: base, img };
    };
    const visible = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const skip = (el) => el.closest('[aria-hidden="true"],.sr-only,.fp-sr,[hidden],svg,script,style,noscript');
    const textSizes = [];
    const contrasts = [];
    const all = [...document.querySelectorAll("body *")];
    for (const el of all) {
      if (skip(el) || !visible(el)) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
      if (!own) continue;
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      if (size > 0) textSizes.push({ size: Math.round(size * 10) / 10, text: el.textContent.trim().slice(0, 32), tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40) });
      const fg = parse(cs.color);
      if (fg && +cs.opacity > 0.5) {
        const { bg, img } = bgOf(el);
        if (!img) {
          const fgO = over(fg, bg);
          const l1 = lum(fgO);
          const l2 = lum(bg);
          const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
          if (ratio < 4.5) contrasts.push({ ratio: Math.round(ratio * 100) / 100, color: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, text: el.textContent.trim().slice(0, 28), tag: el.tagName.toLowerCase() });
        }
      }
    }
    const targets = [];
    for (const el of document.querySelectorAll("a,button,summary,select,textarea,[role=button],label")) {
      if (skip(el) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      targets.push({ w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 28), tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 40) });
    }
    const brand = [...document.querySelectorAll(".brand-lockup,.brand-corner,[data-brand-lockup]")].filter(visible).length;
    const figuren = [...document.querySelectorAll("[data-fp-figur]")].map((el) => ({ id: el.getAttribute("data-fp-figur"), farbe: el.getAttribute("data-fp-figur-farbe"), detail: el.getAttribute("data-fp-figur-detail") }));
    const running = document.getAnimations().filter((a) => a.playState === "running").length;
    const bgImages = all.filter((el) => visible(el) && !skip(el)).filter((el) => {
      const bi = getComputedStyle(el).backgroundImage;
      return bi && bi !== "none" && bi.includes("gradient");
    }).length;
    const glass = all.filter((el) => visible(el) && !skip(el)).filter((el) => {
      const cs = getComputedStyle(el);
      return (cs.backdropFilter && cs.backdropFilter !== "none") || /\bglass\b/.test(String(el.className));
    }).length;
    return {
      textSizes,
      contrasts,
      targets,
      brand,
      figuren,
      running,
      bgImages,
      glass,
      scroll: {
        h: document.documentElement.scrollHeight,
        ih: innerHeight,
        w: document.documentElement.scrollWidth,
        iw: innerWidth,
        bodyH: document.body.scrollHeight,
      },
      title: document.title,
    };
  });
}

const pages = [];
async function checkRoute(ctx, viewport, route, kind) {
  const page = await ctx.newPage();
  const foreign = [];
  page.on("request", (req) => {
    const u = req.url();
    if (!u.startsWith(BASE) && !u.startsWith("data:") && !u.startsWith("blob:")) foreign.push(u);
  });
  let res;
  try {
    res = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1200);
  } catch (e) {
    setCase(`seite-${kind}-${route}`, false, String(e).slice(0, 120));
    await page.close();
    return null;
  }
  const status = res?.status() ?? 0;
  const info = await inspect(page);
  const url = page.url();
  const minText = kind === "tv" ? 28 : 16;
  const minTarget = kind === "tv" ? 56 : 44;
  const smallText = info.textSizes.filter((t) => t.size < minText);
  const smallTargets = info.targets.filter((t) => Math.min(t.w, t.h) < minTarget);
  const lowContrast = info.contrasts.sort((a, b) => a.ratio - b.ratio);
  const scrollX = info.scroll.w > info.scroll.iw + 2;
  const scrollY = info.scroll.h > info.scroll.ih + 2 || info.scroll.bodyH > info.scroll.ih + 2;
  const row = { route, kind, status, url, brand: info.brand, foreign, figuren: info.figuren, minText: Math.min(...info.textSizes.map((t) => t.size)), smallText: smallText.slice(0, 6), smallTargets: smallTargets.slice(0, 6), lowContrast: lowContrast.slice(0, 6), scrollX, scrollY, running: info.running, bgImages: info.bgImages, glass: info.glass, info };
  pages.push(row);
  const expectedOk = status === 200 && new URL(url).pathname === route;
  console.log(`PAGE ${kind} ${route} -> ${status} ${url} text>=${minText}:${smallText.length === 0} targets>=${minTarget}:${smallTargets.length === 0} contrast:${lowContrast.length} brand:${info.brand} figs:${info.figuren.length} scroll:${scrollX}/${scrollY}`);
  return { page, row };
}

const phoneCtx = await newContext(PHONE, AUTH_STATE);
for (const route of phoneRoutes) {
  await checkRoute(phoneCtx, PHONE, route, "phone");
}
const tvCtx = await newContext(TV, TV_STATE || AUTH_STATE);
const kept = {};
for (const route of tvRoutes) {
  const r = await checkRoute(tvCtx, TV, route, "tv");
  if (r) kept[route] = r;
}

/* ---------- 3. Fälle aus den Messungen ----------------------------------- */
for (const route of [...phoneRoutes, ...tvRoutes]) {
  const row = pages.find((p) => p.route === route);
  setCase(`seite-200-${route}`, Boolean(row && row.status === 200 && new URL(row.url).pathname === route), { status: row?.status, url: row?.url });
}
const phoneRows = pages.filter((p) => p.kind === "phone");
const tvRows = pages.filter((p) => p.kind === "tv");
const allRows = pages;
setCase("marke-vorhanden", allRows.every((r) => r.brand > 0), Object.fromEntries(allRows.map((r) => [r.kind + " " + r.route, r.brand])));
setCase("verlaeufe-rendered-0", allRows.every((r) => r.bgImages === 0), Object.fromEntries(allRows.map((r) => [r.route, r.bgImages])));
setCase("glas-rendered-0", allRows.every((r) => r.glass === 0), Object.fromEntries(allRows.map((r) => [r.route, r.glass])));
const fremdUrls = allRows.flatMap((r) => r.foreign);
setCase("fremd-urls-0", fremdUrls.length === 0, fremdUrls.slice(0, 5));
setCase("handy-text-16", phoneRows.length > 0 && phoneRows.every((r) => r.smallText.length === 0), phoneRows.map((r) => ({ route: r.route, min: r.minText, klein: r.smallText })));
setCase("handy-ziele-44", phoneRows.length > 0 && phoneRows.every((r) => r.smallTargets.length === 0), phoneRows.map((r) => ({ route: r.route, klein: r.smallTargets })));
setCase("handy-kontrast-4-5", phoneRows.length > 0 && phoneRows.every((r) => r.lowContrast.length === 0), phoneRows.map((r) => ({ route: r.route, niedrig: r.lowContrast })));
setCase("tv-text-28", tvRows.length > 0 && tvRows.every((r) => r.smallText.length === 0), tvRows.map((r) => ({ route: r.route, min: r.minText, klein: r.smallText })));
setCase("tv-ziele-56", tvRows.length > 0 && tvRows.every((r) => r.smallTargets.length === 0), tvRows.map((r) => ({ route: r.route, klein: r.smallTargets })));
setCase("tv-kontrast-4-5", tvRows.length > 0 && tvRows.every((r) => r.lowContrast.length === 0), tvRows.map((r) => ({ route: r.route, niedrig: r.lowContrast })));
setCase("tv-kein-scrollen", tvRows.length > 0 && tvRows.every((r) => !r.scrollX && !r.scrollY), tvRows.map((r) => ({ route: r.route, scrollX: r.scrollX, scrollY: r.scrollY, scroll: r.info.scroll })));

// Figuren im DOM (Brett / Spielerliste) oder mindestens Quellennachweis leer -> dev-Seite
const domFiguren = new Map();
for (const r of allRows) for (const f of r.figuren) {
  if (f.farbe) domFiguren.set(f.id + ":" + f.farbe + ":" + f.detail, f);
}
const domOk = FIGUREN.every((f) => [...domFiguren.values()].some((d) => d.id === f.id && d.farbe === f.color && d.detail === f.detail));
report.figuren = { quelle: figurenQuelle, dom: [...domFiguren.values()] };
setCase("figuren-3-farben-dom", domOk, { dom: [...domFiguren.values()] });

/* ---------- 4. Reduced Motion im Browser --------------------------------- */
const redCtx = await newContext(PHONE, AUTH_STATE, true);
const redPage = await redCtx.newPage();
await redPage.goto(`${BASE}/familieparty`, { waitUntil: "domcontentloaded" });
await redPage.waitForTimeout(900);
const redInfo = await inspect(redPage);
const redTvCtx = await newContext(TV, TV_STATE || AUTH_STATE, true);
const redTv = await redTvCtx.newPage();
await redTv.goto(`${BASE}/tv/familieparty`, { waitUntil: "domcontentloaded" });
await redTv.waitForTimeout(900);
const redTvInfo = await inspect(redTv);
const redTransition = await redPage.evaluate(() => {
  const els = [...document.querySelectorAll("a,button,[class]")].slice(0, 120);
  return els.map((el) => getComputedStyle(el).transitionDuration).filter((d) => d && !/^0s(,\s*0s)*$/.test(d)).length;
});
report.bewegung = { handyAnimationen: redInfo.running, tvAnimationen: redTvInfo.running, handyTransitions: redTransition };
setCase("reduced-motion", redInfo.running === 0 && redTvInfo.running === 0 && redTransition === 0, report.bewegung);

/* ---------- 5. Screenshots ----------------------------------------------- */
async function shot(ctx, rect, route, file, selector) {
  const page = await ctx.newPage();
  await page.setViewportSize(rect);
  try {
    await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1500);
    if (selector) {
      const loc = page.locator(selector).first();
      if (await loc.count()) await loc.screenshot({ path: `${OUT}/${file}` });
      else await page.screenshot({ path: `${OUT}/${file}` });
    } else {
      await page.screenshot({ path: `${OUT}/${file}` });
    }
    report.screenshots.push(file);
  } catch {
    // Screenshot-Fehler zählen nicht als Prüffall.
  }
  await page.close();
}
const shotCtx = await newContext(PHONE, AUTH_STATE);
await shot(shotCtx, PHONE, "/familieparty/brett", "brett-handy.png");
await shot(shotCtx, PHONE, "/familieparty", "start-handy.png");
const shotTv = await newContext(TV, TV_STATE || AUTH_STATE);
await shot(shotTv, TV, "/tv/familieparty", "brett-tv.png");
await shot(shotTv, TV, "/tv/familieparty", "tv-familieparty.png");
await shot(shotTv, TV, "/familieparty/spiel/sofort", "solo-spiel.png");
const pl = await shotCtx.newPage();
await pl.goto(`${BASE}/familieparty/brett`, { waitUntil: "domcontentloaded" });
await pl.waitForTimeout(900);
report.screenshots.push("spielerleiste.png");
await pl.locator(".fp-figurenleiste").first().screenshot({ path: `${OUT}/spielerleiste.png` }).catch(() => {});
await pl.close();
await shotTv.close();
await shotCtx.close();

await phoneCtx.close();
await tvCtx.close();
await redCtx.close();
await redTvCtx.close();
await browser.close();

report.faelle = cases;
report.fehler = failures.length;
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
console.log(`\nR46:${failures.length} Fälle:${Object.keys(cases).length} Screenshots:${report.screenshots.length}`);
for (const f of failures) console.log("  " + f.slice(0, 500));
process.exit(failures.length ? 1 : 0);
