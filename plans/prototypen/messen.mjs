// Messskript für die Leitbilder (Runde 31).
// Aufruf aus dem Repo-Root mit installiertem Playwright: node plans/prototypen/messen.mjs
// Schreibt Screenshots nach screenshots/runde-31/ und Rohwerte nach tmp/r31-prototypen.json.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const proto = path.join(root, "plans/prototypen");
const out = path.join(root, "screenshots/runde-31");
fs.mkdirSync(out, { recursive: true });

const jobs = [
  { file: "tv-uebersicht.html", name: "01-tv-uebersicht-1920x1080", w: 1920, h: 1080, kind: "tv" },
  { file: "tv-koppeln.html", name: "02-tv-koppeln-1920x1080", w: 1920, h: 1080, kind: "tv" },
  { file: "tv-haus-3d.html", name: "03-tv-haus-3d-1920x1080", w: 1920, h: 1080, kind: "tv" },
  { file: "handy-fernbedienung.html", name: "04-handy-fernbedienung-390x844", w: 390, h: 844, kind: "phone" },
  { file: "tv-uebersicht.html", name: "05-tv-uebersicht-1280x720", w: 1280, h: 720, kind: "tv" },
  { file: "tv-koppeln.html", name: "06-tv-koppeln-1280x720", w: 1280, h: 720, kind: "tv" },
  { file: "tv-haus-3d.html", name: "07-tv-haus-3d-1280x720", w: 1280, h: 720, kind: "tv" },
];

function measure({ minFont, minTarget }) {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
    return true;
  };
  const textEls = [];
  const fonts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = node.textContent.trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el instanceof SVGElement || !vis(el)) continue;
    const cs = getComputedStyle(el);
    const px = Math.round(parseFloat(cs.fontSize) * 10) / 10;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    fonts.push({ text: text.slice(0, 40), px });
    textEls.push({ el, text: text.slice(0, 32), rects });
  }
  // SVG text too
  for (const el of document.querySelectorAll("svg text")) {
    const text = (el.textContent || "").trim();
    if (!text) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 1) continue;
    const px = Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10;
    // scale factor from viewBox
    const svg = el.ownerSVGElement;
    const vb = svg.viewBox.baseVal;
    const scale = vb && vb.width ? svg.getBoundingClientRect().width / vb.width : 1;
    fonts.push({ text: text.slice(0, 40), px: Math.round(px * scale * 10) / 10, svg: true });
  }
  const overlaps = [];
  for (let i = 0; i < textEls.length; i += 1) {
    for (let j = i + 1; j < textEls.length; j += 1) {
      const a = textEls[i];
      const b = textEls[j];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      let hit = false;
      for (const ra of a.rects) {
        for (const rb of b.rects) {
          const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (w > 2 && h > 2) {
            overlaps.push({ a: a.text, b: b.text, w: Math.round(w), h: Math.round(h) });
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
    }
  }
  const outside = [];
  for (const el of document.querySelectorAll("*")) {
    if (el instanceof SVGElement) continue;
    if (!vis(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") continue;
    const r = el.getBoundingClientRect();
    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) {
      outside.push(`${el.tagName.toLowerCase()}.${el.className}`.slice(0, 48));
    }
  }
  const targets = [];
  for (const el of document.querySelectorAll("a[href], button, [role=button], input, select")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    targets.push({
      label: (el.getAttribute("aria-label") || el.textContent || el.tagName).replace(/\s+/g, " ").trim().slice(0, 28),
      w: Math.round(r.width),
      h: Math.round(r.height),
    });
  }
  const low = fonts.filter((f) => f.px < minFont);
  const small = targets.filter((t) => t.w < minTarget || t.h < minTarget);
  const minT = targets.length ? targets.reduce((m, t) => (Math.min(t.w, t.h) < Math.min(m.w, m.h) ? t : m)) : null;
  const minF = fonts.length ? fonts.reduce((m, f) => (f.px < m.px ? f : m)) : null;
  return {
    minFont: minF ? minF.px : null,
    minFontText: minF ? minF.text : null,
    belowFont: low,
    minTarget: minT,
    belowTarget: small,
    overlaps,
    outside: [...new Set(outside)],
    scrollX: document.documentElement.scrollWidth > innerWidth + 1,
    scrollY: document.documentElement.scrollHeight > innerHeight + 1,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    docSize: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
  };
}

const browser = await chromium.launch();
const report = [];
for (const job of jobs) {
  const page = await browser.newPage({ viewport: { width: job.w, height: job.h }, deviceScaleFactor: 1 });
  await page.goto("file://" + path.join(proto, job.file), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, job.name + ".png") });
  const m = await page.evaluate(measure, job.kind === "tv" ? { minFont: 28, minTarget: 56 } : { minFont: 14, minTarget: 44 });
  report.push({ name: job.name, ...m });
  console.log("===", job.name);
  console.log(JSON.stringify({ minFont: m.minFont, minFontText: m.minFontText, belowFont: m.belowFont.length, minTarget: m.minTarget, belowTarget: m.belowTarget.length, overlaps: m.overlaps.length, outside: m.outside.length, scrollX: m.scrollX, scrollY: m.scrollY, docSize: m.docSize, bodyBg: m.bodyBg }));
  if (m.overlaps.length) console.log("  overlaps:", JSON.stringify(m.overlaps.slice(0, 6)));
  if (m.outside.length) console.log("  outside:", m.outside.slice(0, 6));
  if (m.belowTarget.length) console.log("  small targets:", JSON.stringify(m.belowTarget.slice(0, 5)));
  if (m.belowFont.length) console.log("  small fonts:", JSON.stringify(m.belowFont.slice(0, 5)));
  await page.close();
}
await browser.close();
fs.writeFileSync(path.join(root, "tmp/r31-prototypen.json"), JSON.stringify(report, null, 2));
