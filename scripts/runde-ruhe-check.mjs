/**
 * Runde Ruhe: Müll, Woche, Fernbedienung.
 *
 * Prüft die drei Seiten in der Form „Wenn … und …, dann sieht der andere …“:
 * Aufbau, Lesbarkeit, Ziele, Messing-Fokus, gleiche Leiste, kein Scrollen am
 * Fernseher, freie Woche, Fernbedienung ohne WebGL und echte Bereichsseiten.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3000 AUTH_STATE=tmp/rhp-admin-state.json \
 *   LD_LIBRARY_PATH=... FONTCONFIG_PATH=... node scripts/runde-ruhe-check.mjs
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH = kit.states.AUTH_STATE;
const OUT = path.join("screenshots", "runde-ruhe");
fs.mkdirSync(OUT, { recursive: true });

const BRASS = "rgb(201, 162, 39)";
const results = [];
const failures = [];
const screenshots = [];

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

function hasBlue(value) {
  if (!value) return false;
  const m = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return false;
  const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return b > 120 && b > r + 40 && b > g + 20;
}

function hasEmoji(text) {
  return /\p{Extended_Pictographic}/u.test(text || "");
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-webgl",
      "--disable-webgl2",
      "--disable-gpu",
      "--disable-software-rasterizer",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH:
        process.env.LD_LIBRARY_PATH ||
        "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
      FONTCONFIG_PATH: process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts",
    },
  });

  const state = fs.existsSync(AUTH) ? AUTH : undefined;
  async function open(route, width, height, { admin = true } = {}) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      storageState: admin && state ? state : undefined,
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("crash", () => errors.push("page crashed"));
    const res = await page.goto(`${BASE}${route}`, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    // Die Seite wird gestreamt: erst warten, bis sie fertig geladen ist, und
    // bei /muell, bis Abholung und Termine wirklich im Bild stehen. Eine feste
    // Wartezeit allein war unter Rechenlast zu kurz: dann stand /muell noch
    // leer da, obwohl die Seite in Ordnung war.
    await page.waitForLoadState("load", { timeout: 15000 }).catch(() => undefined);
    if (route === "/muell") {
      await page
        .waitForFunction(
          () => {
            const when = document.querySelector("[data-muell-next-when]")?.textContent?.trim() ?? "";
            const rows = document.querySelectorAll('[data-muell-row="upcoming"]').length;
            return when.length > 0 && rows >= 1;
          },
          undefined,
          { timeout: 20000 },
        )
        .catch(() => undefined);
    }
    await page.waitForTimeout(900);
    return { ctx, page, errors, status: res ? res.status() : 0 };
  }

  async function measure(page) {
    return page.evaluate(({ brass }) => {
      const vis = (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return (
          cs.display !== "none" &&
          cs.visibility !== "hidden" &&
          Number(cs.opacity) > 0 &&
          r.width > 1 &&
          r.height > 1
        );
      };
      const fonts = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = (node.textContent || "").trim();
        if (!text) continue;
        const el = node.parentElement;
        if (!el || el.closest(".tvlive") || !vis(el)) continue;
        const cs = getComputedStyle(el);
        const size = parseFloat(cs.fontSize) || 0;
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        fonts.push({ text: text.slice(0, 40), size });
      }
      const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
      const minFontText = fonts.find((f) => f.size === minFont)?.text || "";
      const inView = (el) => {
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
      };
      const targets = [...document.querySelectorAll("a[href], button, [role='button']")]
        .filter((el) => !el.closest(".tvlive") && vis(el) && inView(el))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return {
            label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30),
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        });
      const small = targets.filter((t) => t.w < 56 || t.h < 56);
      const root = document.querySelector("[data-rhp-root]");
      const nav = document.querySelector(".rhp .tvbar, .tvbar");
      const navRect = nav ? nav.getBoundingClientRect() : null;
      const navItems = [...document.querySelectorAll(".rhp .tvbar__item, .tvbar__item")].map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          text: (el.textContent || "").trim(),
          top: Math.round(r.top),
          height: Math.round(r.height),
          outlineBlue: /rgb\(\s*([0-9]+),\s*([0-9]+),\s*([0-9]+)/.test(cs.outlineColor)
            ? cs.outlineColor
            : "",
        };
      });
      const bodyText = document.body.innerText || "";
      return {
        root: Boolean(root),
        page: root?.getAttribute("data-rhp-page") || null,
        docScrollW: document.documentElement.scrollWidth,
        docScrollH: document.documentElement.scrollHeight,
        bodyScrollW: document.body.scrollWidth,
        innerW: innerWidth,
        innerH: innerHeight,
        minFont,
        minFontText,
        small,
        targetCount: targets.length,
        navRect: navRect
          ? {
              top: Math.round(navRect.top),
              height: Math.round(navRect.height),
              bottom: Math.round(navRect.bottom),
            }
          : null,
        navItems,
        hasEmoji: /\p{Extended_Pictographic}/u.test(bodyText),
        brass,
      };
    }, { brass: BRASS });
  }

  async function focusNav(page) {
    return page.evaluate((brass) => {
      const el = document.querySelector(".rhp .tvbar__item, .tvbar__item");
      if (!el) return null;
      el.focus();
      const cs = getComputedStyle(el);
      const active = document.activeElement === el;
      return {
        active,
        outlineStyle: cs.outlineStyle,
        outlineWidth: cs.outlineWidth,
        outlineColor: cs.outlineColor,
        boxShadow: cs.boxShadow,
        brass: cs.outlineColor.includes("201, 162, 39") && cs.outlineColor === brass,
      };
    }, BRASS);
  }

  async function overlaps(page, aSel, bSel) {
    return page.evaluate(
      ({ aSel, bSel }) => {
        const a = document.querySelector(aSel);
        const b = document.querySelector(bSel);
        if (!a || !b) return null;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return !(
          ra.right <= rb.left + 1 ||
          rb.right <= ra.left + 1 ||
          ra.bottom <= rb.top + 1 ||
          rb.bottom <= ra.top + 1
        );
      },
      { aSel, bSel },
    );
  }

  // ---------------------------------------------------------------- /muell --
  const muellViews = {};
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, errors, status } = await open("/muell", w, h);
    const data = await page.evaluate(() => {
      const txt = (sel) => (document.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim();
      const rows = [...document.querySelectorAll('[data-muell-row="upcoming"]')].map((li) => {
        const spans = [...li.querySelectorAll("span")].map((s) => (s.textContent || "").trim());
        return { cells: spans.length, text: spans.join(" | ") };
      });
      const overdueRows = [...document.querySelectorAll('[data-muell-row="overdue"]')].map((li) => {
        const cs = getComputedStyle(li.querySelector(".rhp__rowbin") || li);
        return {
          text: (li.textContent || "").replace(/\s+/g, " ").trim(),
          color: cs.color,
          borderLeft: getComputedStyle(li).borderLeftColor,
        };
      });
      return {
        nextText: txt("[data-muell-next]"),
        when: txt("[data-muell-next-when]"),
        whenDate: txt("[data-muell-next-when-date]"),
        label: txt("[data-muell-next-label]"),
        owner: txt("[data-muell-next-owner]"),
        rows,
        overdueRows,
        overduePresent: Boolean(document.querySelector("[data-muell-overdue]")),
        oldDetail: Boolean(document.querySelector(".detailpage, .detail, [data-detailpage]")),
      };
    });
    const m = await measure(page);
    const f = await focusNav(page);
    const nextVsList = await overlaps(page, "[data-muell-next]", "[data-muell-list]");
    await page.screenshot({ path: path.join(OUT, `muell-${w}x${h}.png`), fullPage: false });
    screenshots.push(`muell-${w}x${h}.png`);
    muellViews[w] = { m, f, data };

    check(
      `Wenn Nico /muell bei ${w}×${h} öffnet und die Seite geladen ist, dann sieht er oben die nächste Abholung mit Wochentag, Datum, Tonne und Zuständiger und darunter die Terminliste.`,
      status === 200 &&
        errors.length === 0 &&
        m.root &&
        m.page === "muell" &&
        !data.oldDetail &&
        Boolean(data.when) &&
        Boolean(data.whenDate) &&
        Boolean(data.label) &&
        Boolean(data.owner) &&
        data.rows.length >= 1 &&
        data.rows.every((r) => r.cells === 3),
      {
        status,
        errors,
        when: data.when,
        whenDate: data.whenDate,
        label: data.label,
        owner: data.owner,
        rows: data.rows.length,
      },
    );
    check(
      `Wenn Nico /muell bei ${w}×${h} sieht und die Seite ganz hineinpasst, dann scrollt sie nicht und jedes Ziel misst mindestens 56 px.`,
      m.docScrollH <= h &&
        m.docScrollW <= w &&
        m.small.length === 0 &&
        m.minFont >= 28 &&
        m.hasEmoji === false,
      { minFont: m.minFont, minFontText: m.minFontText, small: m.small, targets: m.targetCount, scrollH: m.docScrollH },
    );
    check(
      `Wenn Nico /muell bei ${w}×${h} die Abholung und die Terminliste sieht, dann überlappen sich beide Blöcke nicht.`,
      nextVsList === false,
      { overlaps: nextVsList },
    );
    check(
      `Wenn Nico /muell bei ${w}×${h} die Leiste fokussiert, dann sieht er einen Messingrahmen ohne Blau.`,
      Boolean(f && f.active && f.brass && f.outlineStyle === "solid" && !hasBlue(f.outlineColor) && f.boxShadow === "none"),
      f,
    );
    if (data.overduePresent) {
      check(
        `Wenn ein Termin überfällig ist und Nico /muell bei ${w}×${h} öffnet, dann steht die überfällige Zeile in Messing.`,
        data.overdueRows.length >= 1 &&
          data.overdueRows.every((r) => r.color === BRASS && r.borderLeft === BRASS),
        data.overdueRows,
      );
    }
    await ctx.close();
  }

  // ---------------------------------------------------------------- /woche --
  const wocheViews = {};
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, errors, status } = await open("/woche", w, h);
    const data = await page.evaluate(() => {
      const strip = [...document.querySelectorAll("[data-woche-tag]")].map((li) => {
        const cs = getComputedStyle(li);
        return {
          day: li.getAttribute("data-woche-tag"),
          today: li.getAttribute("data-woche-heute") === "true",
          text: (li.textContent || "").replace(/\s+/g, " ").trim(),
          bg: cs.backgroundColor,
          border: cs.borderColor,
          color: cs.color,
        };
      });
      const cols = [...document.querySelectorAll("[data-woche-person]")].map((el) => {
        const r = el.getBoundingClientRect();
        const tasks = [...el.querySelectorAll("[data-woche-task]")].map((t) =>
          (t.textContent || "").replace(/\s+/g, " ").trim(),
        );
        const duty = el.querySelector("[data-woche-dienst]");
        return {
          key: el.getAttribute("data-woche-person"),
          name: el.getAttribute("data-woche-name") || "",
          free: el.getAttribute("data-woche-frei") === "true",
          duty: (duty?.textContent || "").replace(/\s+/g, " ").trim(),
          dutyColor: duty ? getComputedStyle(duty).color : "",
          tasks: tasks.length,
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          scrollH: el.scrollHeight,
          clientH: el.clientHeight,
        };
      });
      return {
        strip,
        cols,
        todayText: (document.querySelector('[data-woche-heute="true"]')?.textContent || "")
          .replace(/\s+/g, " ")
          .trim(),
        oldDetail: Boolean(document.querySelector(".detailpage, .detail, [data-detailpage]")),
      };
    });
    const m = await measure(page);
    const f = await focusNav(page);
    const stripVsGrid = await overlaps(page, "[data-woche-strip]", "[data-woche-grid]");
    await page.screenshot({ path: path.join(OUT, `woche-${w}x${h}.png`), fullPage: false });
    screenshots.push(`woche-${w}x${h}.png`);
    wocheViews[w] = { m, f, data };

    const todayCells = data.strip.filter((s) => s.today);
    const people = data.cols.filter((c) => c.key !== "shared" && c.key !== "pool" && c.key !== "gemeinsam");
    const freePeople = people.filter((c) => c.free);
    const dutyPeople = people.filter((c) => !c.free);
    const colsSorted = [...data.cols].sort((a, b) => a.left - b.left);
    const colsOverlap = colsSorted.some((c, i) => i > 0 && c.left < colsSorted[i - 1].right - 1);
    const allInCols = data.cols.every((c) => c.scrollH <= c.clientH + 2);

    check(
      `Wenn Nico /woche bei ${w}×${h} öffnet und die Seite geladen ist, dann sieht er das Wochenraster der Aufgaben je Person mit heute in Messing und ohne alten Detailaufbau.`,
      status === 200 &&
        errors.length === 0 &&
        m.root &&
        m.page === "woche" &&
        !data.oldDetail &&
        data.strip.length === 7 &&
        todayCells.length === 1 &&
        todayCells[0].text.includes("Heute") &&
        (todayCells[0].color === BRASS || todayCells[0].border === BRASS) &&
        data.cols.length >= 3 &&
        allInCols,
      {
        status,
        errors,
        days: data.strip.length,
        today: data.todayText,
        todayColor: todayCells[0]?.color,
        todayBorder: todayCells[0]?.border,
        columns: data.cols.map((c) => ({ key: c.key, tasks: c.tasks, duty: c.duty })),
      },
    );
    check(
      `Wenn Nico /woche bei ${w}×${h} sieht und die Küche/Waschmaschine-Rotation läuft, dann ist genau eine der Personen frei und die freie Woche steht sichtbar in Messing.`,
      freePeople.length === 1 &&
        dutyPeople.length >= 2 &&
        freePeople[0].duty.includes("frei") &&
        freePeople[0].dutyColor === BRASS &&
        dutyPeople.every((c) => c.duty.length > 0),
      {
        free: freePeople.map((c) => ({ name: c.name, duty: c.duty, color: c.dutyColor })),
        duty: dutyPeople.map((c) => ({ name: c.name, duty: c.duty })),
      },
    );
    check(
      `Wenn Nico /woche bei ${w}×${h} sieht und die Seite ganz hineinpasst, dann scrollt sie nicht, die Spalten überlappen sich nicht und jedes Ziel misst mindestens 56 px.`,
      m.docScrollH <= h &&
        m.docScrollW <= w &&
        !colsOverlap &&
        stripVsGrid === false &&
        m.small.length === 0 &&
        m.minFont >= 28 &&
        m.hasEmoji === false,
      {
        minFont: m.minFont,
        minFontText: m.minFontText,
        small: m.small,
        targets: m.targetCount,
        scrollH: m.docScrollH,
        colsOverlap,
        stripVsGrid,
      },
    );
    check(
      `Wenn Nico /woche bei ${w}×${h} die Leiste fokussiert, dann sieht er einen Messingrahmen ohne Blau.`,
      Boolean(f && f.active && f.brass && f.outlineStyle === "solid" && !hasBlue(f.outlineColor) && f.boxShadow === "none"),
      f,
    );
    await ctx.close();
  }

  // ------------------------------------------------- gleiche Leiste / Fokus --
  const navPages = {};
  for (const route of ["/muell", "/woche", "/tv/buehne", "/tv/muell"]) {
    const { ctx, page, errors, status } = await open(route, 1280, 720);
    const nav = await page.evaluate(() => {
      const bar = document.querySelector(".tvbar");
      const rect = bar?.getBoundingClientRect();
      const items = [...document.querySelectorAll(".tvbar__item")].map((a) => ({
        text: (a.textContent || "").trim(),
        href: a.getAttribute("href"),
        top: Math.round(a.getBoundingClientRect().top),
        height: Math.round(a.getBoundingClientRect().height),
      }));
      const first = document.querySelector(".tvbar__item");
      let focus = null;
      if (first) {
        first.focus();
        const cs = getComputedStyle(first);
        focus = {
          outlineStyle: cs.outlineStyle,
          outlineWidth: cs.outlineWidth,
          outlineColor: cs.outlineColor,
          boxShadow: cs.boxShadow,
        };
      }
      return {
        top: rect ? Math.round(rect.top) : null,
        height: rect ? Math.round(rect.height) : null,
        items,
        focus,
      };
    });
    navPages[route] = { status, errors, nav };
    check(
      `Wenn der TV auf ${route} steht und die Seite geladen ist, dann liegt die Leiste oben mit den fünf Bereichen in fester Reihenfolge und der Fokus ist Messing.`,
      status === 200 &&
        errors.length === 0 &&
        nav.top === 0 &&
        nav.items.length === 5 &&
        nav.items.map((i) => i.text).join("|") === "Heute|Alltag|Küche|Spiele|Haus" &&
        nav.items.every((i) => i.top === nav.items[0].top && i.height >= 56) &&
        nav.focus?.outlineColor === BRASS &&
        nav.focus.outlineStyle === "solid" &&
        nav.focus.boxShadow === "none",
      { status, errors, nav },
    );
    await ctx.close();
  }
  const navRects = Object.values(navPages).map((p) => `${p.nav.top}/${p.nav.height}`);
  check(
    "Wenn Nico zwischen /muell, /woche, /tv/buehne und /tv/muell wechselt und die Leiste auf jeder Seite oben steht, dann sitzt die Navigation immer an derselben Stelle.",
    new Set(navRects).size === 1 && Object.values(navPages).every((p) => p.nav.top === 0),
    navRects,
  );

  // ------------------------------------------------------- Bereichsmodell ----
  const hrefs = Object.values(navPages)
    .map((p) => p.nav.items)
    .flat()
    .map((i) => i.href);
  const uniqueHrefs = [...new Set(hrefs.filter(Boolean))];
  const expectedHrefs = ["/tv/buehne", "/tv/muell", "/tv/essen", "/tv/spiele", "/tv/haus"];
  const areaStatus = {};
  for (const href of uniqueHrefs) {
    const r = await fetch(`${BASE}${href}`, {
      redirect: "manual",
      headers: state
        ? { cookie: JSON.parse(fs.readFileSync(state, "utf8")).cookies.map((c) => `${c.name}=${c.value}`).join("; ") }
        : {},
    });
    areaStatus[href] = r.status;
  }
  const remoteSrc = fs.readFileSync(path.join("lib", "tv", "remote.ts"), "utf8");
  const areaBlock = remoteSrc.match(/export const TV_REMOTE_AREAS[\s\S]*?\n\]/)?.[0] || "";
  check(
    "Wenn der TV die fünf Bereiche öffnet und jeder Eintrag der Fernbedienung angetippt wird, dann öffnet jeder Bereich eine echte Seite in der Reihenfolge der TV-Navigation und kein toter Eintrag bleibt übrig.",
    uniqueHrefs.join("|") === expectedHrefs.join("|") &&
      expectedHrefs.every((h) => areaStatus[h] === 200) &&
      areaBlock.includes("href:") &&
      !/dead|platzhalter|coming soon/i.test(areaBlock) &&
      ["haus3d", "zug", "kisten", "chronik", "budget"].every((id) => !areaBlock.includes(`"${id}"`)),
    { uniqueHrefs, expectedHrefs, areaStatus },
  );

  // --------------------------------------------------------- /fernbedienung --
  const phone = await open("/fernbedienung", 390, 844, { admin: false });
  const koppelData = await phone.page.evaluate(() => {
    const input = document.querySelector(".koppel__input");
    const btn = document.querySelector(".koppel__go");
    const r = btn?.getBoundingClientRect();
    return {
      hasForm: Boolean(input && btn),
      status: document.body.innerText.slice(0, 120),
      btnH: r ? Math.round(r.height) : 0,
      webgl: (() => {
        try {
          const c = document.createElement("canvas");
          return Boolean(c.getContext("webgl") || c.getContext("experimental-webgl"));
        } catch {
          return false;
        }
      })(),
    };
  });
  if (koppelData.hasForm) {
    await phone.page.fill(".koppel__input", "12");
    await phone.page.click(".koppel__go");
    await phone.page.waitForTimeout(600);
  }
  const fehlerData = await phone.page.evaluate(() => {
    const err = document.querySelector(".koppel__error");
                    return {
      text: (err?.textContent || "").replace(/\s+/g, " ").trim(),
      visible: Boolean(err && getComputedStyle(err).display !== "none" && err.getBoundingClientRect().height > 1),
      color: err ? getComputedStyle(err).color : "",
    };
  });
  const koppelM = await measure(phone.page);
  await phone.page.screenshot({ path: path.join(OUT, "fernbedienung-390x844.png"), fullPage: false });
  screenshots.push("fernbedienung-390x844.png");
  check(
    "Wenn Selina die Fernbedienung im Chromium ohne WebGL öffnet und einen zu kurzen Code eingibt, dann sieht sie einen ruhigen Hinweis statt eines Absturzes.",
    phone.status === 200 &&
      phone.errors.length === 0 &&
      koppelData.hasForm &&
      koppelData.webgl === false &&
      koppelM.docScrollW <= 390 &&
      koppelData.btnH >= 56 &&
      fehlerData.visible &&
      fehlerData.text.length > 5 &&
      !hasEmoji(fehlerData.text),
    {
      status: phone.status,
      errors: phone.errors,
      webgl: koppelData.webgl,
      btnH: koppelData.btnH,
      error: fehlerData,
      scrollW: koppelM.docScrollW,
      small: koppelM.small,
      minFont: koppelM.minFont,
    },
  );
  await phone.ctx.close();

  const steuern = await open("/fernbedienung/steuern", 390, 844);
  const steuernText = await steuern.page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 600));
  const steuernM = await measure(steuern.page);
  await steuern.page.screenshot({ path: path.join(OUT, "fernbedienung-steuern-390x844.png"), fullPage: false });
  screenshots.push("fernbedienung-steuern-390x844.png");
  check(
    "Wenn Nico die Fernbedienung im Chromium ohne WebGL öffnet und noch nicht gekoppelt ist, dann sieht er den ruhigen Zustand ohne Absturz und ohne WebGL-Fehler.",
    steuern.status === 200 &&
      steuern.errors.length === 0 &&
      steuernText.length > 0 &&
      steuernM.docScrollW <= 390 &&
      steuernM.hasEmoji === false,
    { status: steuern.status, errors: steuern.errors, text: steuernText.slice(0, 180), scrollW: steuernM.docScrollW, small: steuernM.small },
  );
  await steuern.ctx.close();

  // --------------------------------------------------------- Handy-Sichten ---
  for (const [route, slug] of [
    ["/muell", "muell"],
    ["/woche", "woche"],
  ]) {
    const { ctx, page, errors, status } = await open(route, 390, 844);
    const m = await measure(page);
    await page.screenshot({ path: path.join(OUT, `${slug}-390x844.png`), fullPage: false });
    screenshots.push(`${slug}-390x844.png`);
    check(
      `Wenn Nico ${route} am Handy bei 390×844 öffnet und die Seite geladen ist, dann sieht er die umgebrochene Leiste ohne waagerechtes Scrollen und ohne Fehler.`,
      status === 200 &&
        errors.length === 0 &&
        m.root &&
        m.docScrollW <= 390 &&
        m.bodyScrollW <= 390 &&
        m.small.length === 0 &&
        m.minFont >= 28 &&
        m.hasEmoji === false,
      { status, errors, scrollW: m.docScrollW, bodyScrollW: m.bodyScrollW, small: m.small, minFont: m.minFont, minFontText: m.minFontText },
    );
    await ctx.close();
  }

  check(
    "Wenn ein Fehler in der Fernbedienung auftritt und die Seite ihn abfängt, dann zeigt sie den ruhigen Fehlerzustand mit Messing-Knöpfen statt der blauen Standardseite.",
    fs.existsSync("app/fernbedienung/error.tsx") &&
      fs.readFileSync("app/fernbedienung/error.tsx", "utf8").includes("data-fe-fehler") &&
      fs.readFileSync("app/fernbedienung/fernbedienung.css", "utf8").includes("body .fefehler .fefehler__knopf"),
    { errorBoundary: fs.existsSync("app/fernbedienung/error.tsx") },
  );

  await browser.close();

  const report = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    base: BASE,
    counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
    failures,
    results,
    screenshots,
  };
  fs.writeFileSync(path.join("tmp", "runde-ruhe-check.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.counts));
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("FAIL", err);
  process.exit(1);
});
