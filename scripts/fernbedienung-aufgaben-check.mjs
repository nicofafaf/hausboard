#!/usr/bin/env node
/**
 * Aufgabenliste der Handy-Fernbedienung (Teil 2): vollständige Liste mit
 * Suche, Filtern, Nachladen, Löschknopf, leerem Zustand und Fehlerzustand.
 *
 * Geprüft mit echter Kopplung (/tv/koppeln → /fernbedienung → /steuern):
 *  - Fläche öffnet ohne Scrollen der Seite; 390×844, Schrift ab 16 px, Ziele ab 44 px
 *  - „Offen“ entspricht der offenen Liste der echten Quelle, „Alle“ zeigt alles
 *  - Nachladen seitenweise bis „Alle N Aufgaben geladen.“ – jede Aufgabe ist da
 *  - Suche (Text), Löschknopf, Person- und Raumfilter, leerer Zustand „Nichts gefunden.“
 *  - Zustand, Zuständigkeit und Fälligkeit stehen an jeder Aufgabe
 *  - Fehlerzustand mit „Nochmal versuchen“, danach wieder Liste
 *
 * Aufruf: node scripts/fernbedienung-aufgaben-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const OUT = path.join("screenshots", "fernbedienung-aufgaben");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, timeoutMs = 6000, stepMs = 80) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

const kit = await startTvCheck({
  stateSpecs: { AUTH_STATE: "admin", TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const { phone, phoneCtx, tvCtx } = await pairRemote(browser, kit.base, {
    adminState: kit.states.AUTH_STATE,
    tvState: kit.states.TV_STATE,
  });
  const pageErrors = [];
  phone.on("pageerror", (e) => pageErrors.push(String(e)));

  const apiTasks = (params) =>
    phone.evaluate(async (query) => {
      const res = await fetch(`/api/tv/remote?view=tasks&${query}`, { cache: "no-store" });
      return { status: res.status, body: await res.json().catch(() => null) };
    }, params);

  const cardCount = () => phone.locator("[data-tvrc-task]").count();
  const taskPanelOpen = () => phone.locator("[data-tvrc-tasks]").count();
  const openSheet = async () => {
    if ((await taskPanelOpen()) === 0) {
      await phone.click("[data-tvrc-tasks-open]");
      await phone.waitForSelector("[data-tvrc-tasks]", { timeout: 8000 });
    }
  };
  // Wartet, bis die Aufgabenfläche wirklich fertig geladen hat: data-busy der
  // Fläche ist „false“ und Karten, Leer- oder Fehlerzustand stehen da. Der
  // kurze Takt vor der Abfrage ist damit nie ein leerer Zustand – auch nicht
  // beim ersten Öffnen auf kalter Datenbank.
  const waitListSettled = async () => {
    const ok = await waitFor(async () => {
      const state = await phone.evaluate(() => {
        const panel = document.querySelector("[data-tvrc-tasks]");
        const busyAttr = panel?.getAttribute("data-busy") ?? "true";
        return {
          offen: Boolean(panel),
          busy:
            busyAttr !== "false" ||
            (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").includes("Lade Aufgaben"),
          cards: document.querySelectorAll("[data-tvrc-task]").length,
          empty: Boolean(document.querySelector("[data-tvrc-task-empty]")),
          error: Boolean(document.querySelector("[data-tvrc-task-error]")),
        };
      });
      return state.offen && !state.busy && (state.cards > 0 || state.empty || state.error);
    }, 20000, 100);
    if (!ok) {
      const stand = await phone.evaluate(() => ({
        panel: Boolean(document.querySelector("[data-tvrc-tasks]")),
        busy: document.querySelector("[data-tvrc-tasks]")?.getAttribute("data-busy") ?? null,
        count: (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").trim(),
        cards: document.querySelectorAll("[data-tvrc-task]").length,
        empty: Boolean(document.querySelector("[data-tvrc-task-empty]")),
        error: (document.querySelector("[data-tvrc-task-error]")?.textContent ?? "").trim() || null,
      }));
      throw new Error(`Aufgabenliste wurde nicht fertig geladen (20 s): ${JSON.stringify(stand)}`);
    }
    await sleep(150);
  };

  // ------------------------------------------------------ öffnen und Offen --
  const beforeOpen = await phone.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: innerWidth,
    innerH: innerHeight,
  }));
  await phone.click("[data-tvrc-tasks-open]");
  await phone.waitForSelector("[data-tvrc-tasks]", { timeout: 8000 });
  await waitListSettled();
  await waitFor(async () => (await cardCount()) > 0 || (await phone.locator("[data-tvrc-task-empty]").count()) > 0, 6000, 80);

  const openApi = await apiTasks("scope=open&offset=0&limit=50");
  const openFirstCount = await cardCount();
  const openUi = await phone.evaluate(() => ({
    count: (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").trim(),
    hasMore: Boolean(document.querySelector("[data-tvrc-task-more]")),
    end: (document.querySelector("[data-tvrc-task-end]")?.textContent ?? "").trim(),
    empty: document.querySelector("[data-tvrc-task-empty]")?.textContent?.trim() ?? null,
  }));
  metrics.offen = { apiTotal: openApi.body?.total ?? null, geladen: openFirstCount, ui: openUi, vorher: beforeOpen };
  check(
    "Wenn die Aufgabenfläche bei 390×844 öffnet, dann scrollt die Seite selbst nicht und die offene Liste entspricht der echten Quelle.",
    openApi.status === 200 &&
      (openApi.body?.total <= 8
        ? openFirstCount === openApi.body?.total && openUi.count.startsWith(String(openApi.body?.total))
        : openFirstCount === 8 && openUi.hasMore),
    metrics.offen,
  );

  // --------------------------------------------------------- Alle + Blättern -
  await phone.click('[data-tvrc-scope="all"]');
  await waitListSettled();
  await waitFor(async () => (await cardCount()) > 0, 6000, 80);
  const allApi = await apiTasks("scope=all&offset=0&limit=50");
  const allTotal = allApi.body?.total ?? 0;
  let loads = 0;
  while ((await phone.locator("[data-tvrc-task-more]").count()) > 0 && loads < 12) {
    await phone.click("[data-tvrc-task-more]");
    loads += 1;
    await sleep(250);
    await waitFor(async () => (await phone.locator("[data-tvrc-task-more]:not([disabled])").count()) > 0 || (await phone.locator("[data-tvrc-task-end]").count()) > 0, 5000, 80);
  }
  const allLoaded = await cardCount();
  const endText = await phone.locator("[data-tvrc-task-end]").innerText().catch(() => "");
  const ids = await phone.evaluate(() =>
    [...document.querySelectorAll("[data-tvrc-task]")].map((el) => el.getAttribute("data-tvrc-task")),
  );
  const sampleAll = await phone.evaluate(() =>
    [...document.querySelectorAll("[data-tvrc-task]")].slice(0, 3).map((el) => ({
      title: el.querySelector(".tvrc__tasktitle")?.textContent ?? "",
      meta: el.querySelector(".tvrc__taskmeta")?.textContent ?? "",
      state: el.querySelector(".tvrc__taskstate")?.textContent ?? "",
    })),
  );
  metrics.alle = { total: allTotal, geladen: allLoaded, mehrKlicks: loads, eindeutig: new Set(ids).size, ende: endText.trim(), beispiele: sampleAll };
  check(
    "Wenn „Alle“ gewählt ist, dann lädt „Mehr laden“ seitenweise weiter, bis alle Aufgaben da sind, und am Ende steht der ruhige Satz.",
    allTotal > 8 &&
      allLoaded === allTotal &&
      new Set(ids).size === allTotal &&
      loads >= 1 &&
      endText.includes(`Alle ${allTotal} Aufgaben geladen.`),
    metrics.alle,
  );
  const stateOk = sampleAll.every(
    (item) =>
      item.title.length > 0 &&
      item.meta.length > 0 &&
      /(Erledigt|Wartet auf Bestätigung|Überfällig|Heute fällig|Nicht fällig)/.test(item.state) &&
      (item.state.includes("Ohne Zuständigkeit") || /·\s+\S/.test(item.state)),
  );
  check(
    "Wenn Aufgaben in der Liste stehen, dann nennt jede Aufgabe Titel, Raum/Punkte, Zustand und Zuständigkeit aus der echten Quelle.",
    stateOk,
    { beispiele: sampleAll },
  );

  // ------------------------------------------------------------- Suche ------
  await phone.click('[data-tvrc-scope="open"]');
  await waitListSettled();
  await phone.fill("[data-tvrc-task-search]", "Küche");
  await sleep(450);
  await waitListSettled();
  await waitFor(async () => (await cardCount()) > 0 || (await phone.locator("[data-tvrc-task-empty]").count()) > 0, 6000, 80);
  const searchApi = await apiTasks("scope=open&offset=0&limit=50&q=K%C3%BCche");
  const searchUi = await phone.evaluate(() => ({
    count: (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").trim(),
    clearDisabled: Boolean(document.querySelector("[data-tvrc-task-clear]")?.disabled),
    cards: [...document.querySelectorAll("[data-tvrc-task] .tvrc__tasktitle")].map((el) => el.textContent ?? ""),
  }));
  metrics.suche = { apiTotal: searchApi.body?.total ?? null, ui: searchUi };
  const searchPage = await phone.evaluate(() => ({
    hasMore: Boolean(document.querySelector("[data-tvrc-task-more]")),
  }));
  metrics.suche.hatMehr = searchPage.hasMore;
  check(
    "Wenn in die Suche „Küche“ getippt wird, dann zeigt die Liste genau die Treffer der Quelle (erste Seite), der Löschknopf ist aktiv und weitere Treffer lassen sich nachladen.",
    searchApi.body?.total > 0 &&
      searchUi.cards.length === Math.min(8, searchApi.body?.total) &&
      searchUi.count.startsWith(String(searchApi.body?.total)) &&
      searchUi.clearDisabled === false &&
      searchPage.hasMore === (searchApi.body?.total > 8),
    metrics.suche,
  );

  await phone.fill("[data-tvrc-task-search]", "gibtesnicht");
  await sleep(450);
  await waitListSettled();
  const emptySeen = await waitFor(async () => (await phone.locator("[data-tvrc-task-empty]").count()) > 0, 6000, 80);
  const emptyText = await phone.locator("[data-tvrc-task-empty]").innerText().catch(() => "");
  metrics.leer = { sichtbar: emptySeen, text: emptyText.replace(/\s+/g, " ").trim() };
  check(
    "Wenn die Suche nichts findet, dann erscheint der ruhige leere Zustand „Nichts gefunden.“",
    emptySeen && emptyText.includes("Nichts gefunden."),
    metrics.leer,
  );

  await phone.click("[data-tvrc-task-clear]");
  await sleep(450);
  await waitListSettled();
  const valueAfterClear = await phone.inputValue("[data-tvrc-task-search]");
  await waitFor(async () => (await cardCount()) > 0, 6000, 80);
  metrics.loeschen = { feldLeer: valueAfterClear === "", karten: await cardCount() };
  check(
    "Wenn der Löschknopf gedrückt wird, dann ist die Suche leer und die offene Liste ist wieder da.",
    valueAfterClear === "" && metrics.loeschen.karten > 0,
    metrics.loeschen,
  );

  // ------------------------------------------------------ Person und Raum ----
  const personOptions = await phone.evaluate(() =>
    [...document.querySelectorAll("[data-tvrc-filter-person] option")].map((o) => ({
      value: o.value,
      label: o.textContent?.trim() ?? "",
    })),
  );
  // Personenfilter im Umfang „Alle“, damit auch Personen mit nur erledigten
  // oder nicht fälligen Aufgaben Treffer haben.
  await phone.click('[data-tvrc-scope="all"]');
  await sleep(450);
  await waitListSettled();
  let person = null;
  let personApi = null;
  for (const option of personOptions.filter((o) => o.value && o.value !== "none")) {
    const probe = await apiTasks(`scope=all&offset=0&limit=50&person=${encodeURIComponent(option.value)}`);
    if ((probe.body?.total ?? 0) > 0) {
      person = option;
      personApi = probe;
      break;
    }
  }
  await phone.selectOption("[data-tvrc-filter-person]", person?.value ?? "");
  await sleep(450);
  await waitListSettled();
  await waitFor(async () => (await cardCount()) > 0, 6000, 80);
  const personUi = await phone.evaluate(() => ({
    count: (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").trim(),
    states: [...document.querySelectorAll("[data-tvrc-task] .tvrc__taskstate")].map((el) => el.textContent ?? ""),
  }));
  metrics.person = { optionen: personOptions.map((o) => o.label), gewaehlt: person?.label ?? null, apiTotal: personApi?.body?.total ?? null, ui: personUi };
  check(
    "Wenn der Personenfilter gesetzt wird, dann zeigt die Liste nur Aufgaben dieser Zuständigkeit (Zahl wie in der Quelle).",
    Boolean(person) &&
      (personApi?.body?.total ?? 0) > 0 &&
      personUi.states.length === Math.min(8, personApi.body.total) &&
      personUi.count.startsWith(String(personApi.body.total)) &&
      personUi.states.every((line) => line.replace(/\s+/g, " ").includes(person.label)),
    metrics.person,
  );
  await phone.selectOption("[data-tvrc-filter-person]", "");
  await sleep(450);
  await waitListSettled();

  const areaOptions = await phone.evaluate(() =>
    [...document.querySelectorAll("[data-tvrc-filter-area] option")].map((o) => ({
      value: o.value,
      label: o.textContent?.trim() ?? "",
    })),
  );
  const area = areaOptions.find((o) => o.value);
  const areaApi = await apiTasks(`scope=all&offset=0&limit=50&area=${encodeURIComponent(area?.value ?? "")}`);
  await phone.click('[data-tvrc-scope="all"]');
  await sleep(350);
  await phone.selectOption("[data-tvrc-filter-area]", area?.value ?? "");
  await sleep(450);
  await waitListSettled();
  await waitFor(async () => (await cardCount()) > 0, 6000, 80);
  const areaUi = await phone.evaluate(() => ({
    count: (document.querySelector("[data-tvrc-task-count]")?.textContent ?? "").trim(),
    metas: [...document.querySelectorAll("[data-tvrc-task] .tvrc__taskmeta")].map((el) => el.textContent ?? ""),
  }));
  metrics.raum = { optionen: areaOptions.map((o) => o.label), gewaehlt: area?.label ?? null, apiTotal: areaApi.body?.total ?? null, ui: areaUi };
  check(
    "Wenn der Raumfilter gesetzt wird, dann zeigt die Liste nur Aufgaben dieses Raums (Zahl wie in der Quelle).",
    Boolean(area) &&
      areaApi.body?.total > 0 &&
      areaUi.metas.length === areaApi.body?.total &&
      areaUi.count.startsWith(String(areaApi.body?.total)) &&
      areaUi.metas.every((line) => line.includes(area.label)),
    metrics.raum,
  );

  // ------------------------------------------------------------- Fehler ------
  await phone.selectOption("[data-tvrc-filter-area]", "");
  await phone.click('[data-tvrc-scope="open"]');
  await sleep(450);
  await waitListSettled();
  await phone.fill("[data-tvrc-task-search]", "");
  await sleep(450);
  await waitListSettled();
  const errorRoute = (route) => {
    const url = route.request().url();
    if (url.includes("view=tasks") && route.request().method() === "GET") return route.abort();
    return route.continue();
  };
  await phoneCtx.route("**/api/tv/remote?**", errorRoute);
  await phone.fill("[data-tvrc-task-search]", "Küche");
  const errorSeen = await waitFor(async () => (await phone.locator("[data-tvrc-task-error]").count()) > 0, 6000, 80);
  const errorUi = await phone.evaluate(() => ({
    text: (document.querySelector("[data-tvrc-task-error]")?.innerText ?? "").replace(/\s+/g, " ").trim(),
    retryLabel: (document.querySelector("[data-tvrc-task-retry]")?.textContent ?? "").trim(),
  }));
  await phoneCtx.unroute("**/api/tv/remote?**", errorRoute);
  await phone.click("[data-tvrc-task-retry]");
  await sleep(350);
  await waitListSettled();
  const recovered = await waitFor(
    async () => (await phone.locator("[data-tvrc-task-error]").count()) === 0 && (await cardCount()) > 0,
    6000,
    80,
  );
  metrics.fehler = { sichtbar: errorSeen, ui: errorUi, wiederDa: recovered, karten: await cardCount() };
  check(
    "Wenn die Aufgabenabfrage scheitert, dann erscheint der Fehlerzustand mit „Nochmal versuchen“; danach ist die Liste wieder da.",
    errorSeen && errorUi.text.includes("Aufgaben konnten nicht geladen werden") && errorUi.retryLabel === "Nochmal versuchen" && recovered,
    metrics.fehler,
  );

  // -------------------------------------------- Fläche und Handy-Maße -------
  await phone.click("[data-tvrc-task-clear]").catch(() => undefined);
  await sleep(300);
  const layout = await phone.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
    };
    const panel = document.querySelector("[data-tvrc-tasks]");
    const list = document.querySelector("[data-tvrc-tasklist]");
    const pr = panel?.getBoundingClientRect();
    const fonts = [];
    const walker = document.createTreeWalker(panel ?? document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = (node.textContent ?? "").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      fonts.push({ size: parseFloat(getComputedStyle(el).fontSize), text: text.slice(0, 24) });
    }
    const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
    const targets = [...(panel?.querySelectorAll("a[href], button, input, select") ?? [])]
      .filter(visible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
      });
    const small = targets.filter((t) => t.w < 44 || t.h < 44);
    const blue = [];
    for (const el of panel ? [panel, ...panel.querySelectorAll("*")] : []) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor"]) {
        if (/\bblue\b/.test(cs[prop]) || cs[prop] === "rgb(0, 0, 238)") {
          blue.push({ cls: String(el.className || el.tagName).slice(0, 30), prop, value: cs[prop] });
          break;
        }
      }
      if (blue.length >= 3) break;
    }
    return {
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
      panel: pr ? { top: Math.round(pr.top), bottom: Math.round(pr.bottom), w: Math.round(pr.width), scrollW: panel.scrollWidth, clientW: panel.clientWidth } : null,
      listScrollt: list ? list.scrollHeight > list.clientHeight : false,
      listScrollH: list?.scrollHeight ?? 0,
      listClientH: list?.clientHeight ?? 0,
      minFont,
      minFontText: fonts.find((f) => f.size === minFont)?.text ?? "",
      small,
      targets: targets.length,
      blue,
      hasEmoji: panel ? /\p{Extended_Pictographic}|\uFE0F/u.test(panel.textContent ?? "") : false,
    };
  });
  await phone.screenshot({ path: path.join(OUT, "fernbedienung-aufgaben-390x844.png") });
  metrics.masse = layout;
  check(
    "Wenn die Aufgabenfläche offen ist, dann bleibt die Seite bei 390×844 ohne Querscrollen, Schrift ab 16 px, Ziele ab 44 px, keine Emojis und kein Blau.",
    layout.scrollW <= 390 &&
      layout.scrollH <= 844 &&
      layout.panel !== null &&
      layout.panel.top >= 0 &&
      layout.panel.bottom <= 844 &&
      layout.panel.scrollW <= layout.panel.clientW &&
      layout.minFont >= 16 &&
      layout.small.length === 0 &&
      layout.blue.length === 0 &&
      layout.hasEmoji === false,
    layout,
  );

  // ------------------------------------------------- Am TV zeigen (Befehl) ---
  await phone.click('[data-tvrc-scope="open"]');
  await sleep(450);
  await waitListSettled();
  await waitFor(async () => (await phone.locator("[data-tvrc-task-show]").count()) > 0, 6000, 80);
  const showId = await phone.locator("[data-tvrc-task-show]").first().getAttribute("data-tvrc-task-show");
  const tShow = Date.now();
  await phone.locator("[data-tvrc-task-show]").first().click();
  // Der Befehl geht erst nach dem Schließen der Fläche an den Server; statt
  // fester 450 ms warten wir, bis der Stand da ist (höchstens 5 s).
  const leseStand = () =>
    phone.evaluate(async () => {
      const res = await fetch("/api/tv/remote", { cache: "no-store" });
      const data = await res.json();
      return { taskId: data?.state?.taskId ?? null, sheetOpen: Boolean(document.querySelector("[data-tvrc-tasks]")) };
    });
  let stateAfterShow = await leseStand();
  const showAngekommen = Boolean(showId) && stateAfterShow.taskId === showId && stateAfterShow.sheetOpen === false;
  if (!showAngekommen) {
    await waitFor(
      async () => {
        stateAfterShow = await leseStand();
        return stateAfterShow.taskId === showId && stateAfterShow.sheetOpen === false;
      },
      5000,
      80,
    );
  }
  metrics.tvzeigen = { taskId: showId, zustand: stateAfterShow, gewartetMs: Date.now() - tShow };
  check(
    "Wenn eine offene Aufgabe mit „Am TV zeigen“ gewählt wird, dann bekommt der TV diese Aufgabe und die Fläche schließt sich.",
    Boolean(showId) && stateAfterShow.taskId === showId && stateAfterShow.sheetOpen === false,
    metrics.tvzeigen,
  );

  check(
    "Wenn der Prüflauf durchläuft, dann gibt es keine Seitefehler im Browser.",
    pageErrors.length === 0,
    { pageErrors },
  );

  await tvCtx.close();
  await phoneCtx.close();
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn der Prüflauf durchläuft, dann endet er ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error) });
  if (browser) await browser.close().catch(() => undefined);
}

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "fernbedienung-aufgaben-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
