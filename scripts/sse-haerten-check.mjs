#!/usr/bin/env node
/**
 * SSE-Härtung: Der TV-Bühnen-Strom (/api/events) muss einen Verbindungsabbruch
 * überstehen und danach wieder per Signal statt Takt laufen.
 *
 * Aufbau: Vor dem lokalen Prüf-Server sitzt ein winziger TCP-Proxy im Skript.
 * „Netz weg“ heißt: alle Verbindungen kappen und 4 s keine neuen annehmen –
 * wie ein Server-Neustart oder ein Netzausfall. Der Proxy zählt zugleich die
 * offenen Ereignisströme (/api/events) auf der Serverseite.
 *
 * Gemessen am echten TV-Bildschirm (/tv, 1920×1080) mit gekoppeltem Handy:
 *  - vor dem Abbruch: offene Ströme = TV (Bühne + Haus-Reaktion) und Handy
 *    (Haus-Reaktion), getrennte Zuhörer auf demselben /api/events-Strom
 *  - während des Abbruchs (4 s): die TV-Seite bleibt stehen, kein Seitenfehler,
 *    die Bühne fragt im normalen Takt weiter (Rückfallebene ohne SSE)
 *  - nach dem Abbruch: der Ereignisstrom ist innerhalb von 8 s wieder offen,
 *    die Zahl der offenen Ströme ist genau wie vorher (kein Doppel-Stream),
 *    und der TV hat sofort nachgeladen
 *  - danach: Leerlauf im Sicherheitstakt (Abstände ≥ 1,5 s, höchstens 6
 *    Abfragen in 10 s), Kartenwahl kommt per Signal in unter 1,5 s an, die
 *    Bühnenabfrage läuft dafür innerhalb von 500 ms nach dem Drücken
 *  - keine Seitenfehler
 *
 * Aufruf: node scripts/sse-haerten-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 *
 * Zehn-Minuten-Probe (Speicher/Ströme, einmalig): node scripts/sse-haerten-check.mjs --lang
 */
import { chromium } from "playwright";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { startTvCheck, ensureChromium } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const LANG = process.argv.includes("--lang");
const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

const rssVon = (pid) => {
  try {
    const m = /VmRSS:\s+(\d+) kB/.exec(fs.readFileSync(`/proc/${pid}/status`, "utf8"));
    return m ? Math.round(Number(m[1]) / 1024) : null;
  } catch {
    return null;
  }
};
/** Server-Prozess dieses Laufs: Kind dieses Skripts mit „next-server“. */
const serverPid = () => {
  try {
    for (const name of fs.readdirSync("/proc")) {
      if (!/^\d+$/.test(name)) continue;
      try {
        const status = fs.readFileSync(`/proc/${name}/status`, "utf8");
        const ppid = Number(/PPid:\s+(\d+)/.exec(status)?.[1] ?? -1);
        if (ppid !== process.pid) continue;
        const cmd = fs.readFileSync(`/proc/${name}/cmdline`, "utf8").replace(/\0/g, " ");
        if (cmd.includes("next-server") || cmd.includes("next start")) return Number(name);
      } catch {
        // Prozess schon weg.
      }
    }
  } catch {
    // kein /proc
  }
  return null;
};

// ---------------------------------------------------------------- Proxy ------
/** Leitet alles an den Prüf-Server weiter; kappen = alle Verbindungen zu, 4 s dicht. */
async function starteProxy(upstreamBase) {
  const up = new URL(upstreamBase);
  let dicht = false;
  const sockets = new Set();
  const sse = new Set();
  const sseEreignisse = [];
  const server = http.createServer((req, res) => {
    const istSse = req.url === "/api/events" || req.url.startsWith("/api/events?");
    const preq = http.request(
      {
        host: up.hostname,
        port: up.port,
        method: req.method,
        path: req.url,
        headers: { ...req.headers, host: up.host },
      },
      (pres) => {
        if (istSse) {
          sse.add(pres);
          sseEreignisse.push({ art: "start", t: Date.now() });
        }
        res.writeHead(pres.statusCode ?? 502, pres.headers);
        if (istSse) res.flushHeaders();
        pres.pipe(res);
        const ende = () => {
          if (sse.delete(pres)) sseEreignisse.push({ art: "ende", t: Date.now() });
          if (!res.writableEnded) res.end();
        };
        pres.on("close", ende);
        pres.on("error", ende);
        res.on("close", () => {
          if (sse.delete(pres)) sseEreignisse.push({ art: "ende", t: Date.now() });
          preq.destroy();
        });
      },
    );
    preq.on("error", () => {
      try {
        res.destroy();
      } catch {
        // egal
      }
    });
    req.pipe(preq);
  });
  server.on("connection", (sock) => {
    if (dicht) {
      sock.destroy();
      return;
    }
    sockets.add(sock);
    sock.on("close", () => sockets.delete(sock));
  });
  const port = await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server.address().port)));
  return {
    base: `http://127.0.0.1:${port}`,
    sseOffen: () => sse.size,
    sseEreignisse,
    kappen() {
      dicht = true;
      for (const s of [...sockets]) s.destroy();
    },
    oeffnen() {
      dicht = false;
    },
    async schliessen() {
      dicht = true;
      for (const s of [...sockets]) s.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

let browser;
let proxy;
try {
  await ensureChromium();
  proxy = await starteProxy(kit.base);
  const BASE = proxy.base;
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const { phone, tvCtx } = await pairRemote(browser, BASE, {
    adminState: kit.states.AUTH_STATE,
    tvState: kit.states.TV_STATE,
  });
  const pageErrors = [];
  const tv = tvCtx.pages()[0] ?? (await tvCtx.newPage());
  await tv.setViewportSize({ width: 1920, height: 1080 });
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 160)}`));
  phone.on("pageerror", (e) => pageErrors.push(`Handy: ${String(e).slice(0, 160)}`));

  // Bühnenabfragen über CDP zählen: so zählen auch Abfragen, die während des
  // Abbruchs scheitern (Playwright meldet gescheiterte fetch nicht als request).
  const cdp = await tvCtx.newCDPSession(tv);
  await cdp.send("Network.enable");
  const buehneCalls = [];
  cdp.on("Network.requestWillBeSent", (e) => {
    try {
      if (e.request.method === "GET" && new URL(e.request.url).pathname === "/api/tv/buehne") {
        buehneCalls.push(Date.now());
      }
    } catch {
      // egal
    }
  });

  await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await tv.waitForTimeout(2500);
  // W2: Der Fernbedienungs-Kartenwechsel pausiert die Dia-Show (Pause-Zeitpunkt ändert sich).
  const ansicht = () =>
    tv.evaluate(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-pause-bis") ?? null);
  const druecke = async (command) => {
    const t0 = Date.now();
    const res = await phone.evaluate(async (cmd) => {
      const r = await fetch("/api/tv/remote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command: cmd }),
        cache: "no-store",
      });
      return r.ok ? "ok" : `status ${r.status}`;
    }, command);
    return { t0, res, postMs: Date.now() - t0 };
  };
  const wartenBis = async (cond, ms) => {
    const ende = Date.now() + ms;
    while (Date.now() < ende) {
      if (cond()) return true;
      await tv.waitForTimeout(100);
    }
    return cond();
  };

  const baseline = proxy.sseOffen();
  metrics.start = { offeneStroeme: baseline };
  check(
    "Vor dem Abbruch sind die Ereignisströme offen: je Seite der Strom der Bühne (buehneClient) und der der Haus-Reaktion (HausReaktionBridge), also mehrere getrennte Zuhörer auf /api/events.",
    baseline >= 2,
    metrics.start,
  );

  // ------------------------------------------------------ Verbindung kappen --
  const vorKappen = buehneCalls.length;
  proxy.kappen();
  const tKappen = Date.now();
  await tv.waitForTimeout(4000);
  const waehrend = {
    dauerMs: Date.now() - tKappen,
    offeneStroeme: proxy.sseOffen(),
    buehneAbfragen: buehneCalls.length - vorKappen,
    seiteSteht: (await tv.locator("[data-tvh-root]").count()) > 0,
  };
  metrics.abbruch = waehrend;
  check(
    "Verbindung weg (4 s): Der TV bleibt stehen, kein Seitenfehler, die Bühne fragt im normalen Takt weiter (Rückfallebene ohne SSE, sichtbar an mehreren Abfragen).",
    waehrend.seiteSteht && waehrend.offeneStroeme === 0 && waehrend.buehneAbfragen >= 2 && pageErrors.length === 0,
    waehrend,
  );

  // ------------------------------------------------------ Verbindung zurück --
  const nachKappenCalls = buehneCalls.length;
  proxy.oeffnen();
  const tZurueck = Date.now();
  const wiederDa = await wartenBis(() => proxy.sseOffen() >= baseline, 10000);
  const reconnectMs = Date.now() - tZurueck;
  await tv.waitForTimeout(1500);
  const nachher = {
    wiederDa,
    reconnectMs,
    offeneStroeme: proxy.sseOffen(),
    erwartet: baseline,
    buehneNachladen: buehneCalls.length - nachKappenCalls,
  };
  metrics.nachVerbindung = nachher;
  check(
    "Verbindung zurück: Der TV hat den Ereignisstrom in unter 8 s wieder offen, genau so viele Ströme wie vorher (kein Doppel-Stream), und lädt die Bühne sofort nach.",
    wiederDa && reconnectMs <= 8000 && nachher.offeneStroeme === baseline && nachher.buehneNachladen >= 1,
    nachher,
  );

  // ------------------------------------------------------ Leerlauf -----------
  const idleStart = buehneCalls.length;
  await tv.waitForTimeout(10000);
  const idleCalls = buehneCalls.slice(idleStart);
  const leerlauf = {
    abfragen10s: idleCalls.length,
    abstaendeMs: idleCalls.slice(1).map((t, i) => t - idleCalls[i]),
  };
  metrics.leerlauf = leerlauf;
  check(
    "Nach dem Neuverbinden läuft der TV wieder ruhig: im Leerlauf (10 s) höchstens 6 Bühnenabfragen und Abstände ab 1,5 s (Sicherheitstakt, kein 150-ms-Takt; Signal ist der Hauptweg; null Abfragen in 10 s sind erlaubt, wenn der Takt nicht in das Fenster fällt).",
    idleCalls.length <= 6 && leerlauf.abstaendeMs.every((a) => a >= 1500),
    leerlauf,
  );

  // ------------------------------------------------------ Signal ------------
  await druecke({ kind: "card", card: "heute" });
  await tv.waitForTimeout(500);
  const laeufe = [];
  for (let i = 0; i < 3; i += 1) {
    const vor = await ansicht();
    const vorCall = buehneCalls.length;
    const { t0, res, postMs } = await druecke({ kind: "card", card: i % 2 === 0 ? "spiele" : "heute" });
    let angekommen = true;
    try {
      await tv.waitForFunction(
        (prev) => (document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-pause-bis") ?? null) !== prev,
        vor,
        { timeout: 3000, polling: 10 },
      );
    } catch {
      angekommen = false;
    }
    const ms = Date.now() - t0;
    const nach = await ansicht();
    const abfrageNachMs = buehneCalls.length > vorCall ? buehneCalls[vorCall] - t0 : null;
    laeufe.push({ res, postMs, ms, angekommen: angekommen && nach !== vor, abfrageNachMs });
    await tv.waitForTimeout(300);
  }
  metrics.signal = { laeufe, offeneStroeme: proxy.sseOffen() };
  check(
    "Nach dem Neuverbinden kommt die Kartenwahl wieder per Signal: alle drei Eingaben kommen unter 1,5 s an, die Bühnenabfrage des TV läuft jeweils innerhalb von 500 ms nach dem Drücken (nicht erst mit dem 10-s-Takt), weiter kein Doppel-Stream.",
    laeufe.every(
      (l) =>
        l.angekommen && l.res === "ok" && l.ms <= 1500 && l.abfrageNachMs !== null && l.abfrageNachMs <= 500,
    ) && proxy.sseOffen() === baseline,
    metrics.signal,
  );

  // ------------------------------------------------------ 10-Minuten-Probe ---
  if (LANG) {
    console.log("[sse] Zehn-Minuten-Probe: offener Strom, Speicher und Ströme je Minute …");
    const pid = serverPid();
    const rssStart = pid ? rssVon(pid) : null;
    const minuten = [];
    let buehneSumme = 0;
    for (let m = 1; m <= 10; m += 1) {
      const s0 = buehneCalls.length;
      await tv.waitForTimeout(60_000);
      const buehne = buehneCalls.length - s0;
      buehneSumme += buehne;
      const rss = pid ? rssVon(pid) : null;
      minuten.push({ minute: m, buehneAbfragen: buehne, offeneStroeme: proxy.sseOffen(), rssMb: rss });
      console.log(`[sse] Minute ${m}: buehne ${buehne}, Ströme offen ${proxy.sseOffen()}, RSS ${rss ?? "?"} MB`);
    }
    const rssEnd = pid ? rssVon(pid) : null;
    // Die ersten Minuten füllen den V8-Heap und Code-Caches (Einschwingen).
    // Ein Leck zeigt sich als weiteres Wachstum danach: Minute 5 bis Minute 10.
    const rssAbMinute5 = minuten.slice(4).map((x) => x.rssMb).filter((x) => typeof x === "number");
    const wachstum = rssStart !== null && rssEnd !== null ? rssEnd - rssStart : null;
    const wachstumNachEinschwingen =
      rssAbMinute5.length > 0 && rssEnd !== null ? rssEnd - rssAbMinute5[0] : null;
    metrics.lang = {
      serverPid: pid,
      minuten,
      buehneSumme,
      rssStartMb: rssStart,
      rssEndMb: rssEnd,
      rssWachstumMb: wachstum,
      rssWachstumAbMinute5Mb: wachstumNachEinschwingen,
      sseStartsGesamt: proxy.sseEreignisse.filter((e) => e.art === "start").length,
    };
    check(
      "Zehn Minuten offener Strom: kein Doppel-Stream (Ströme bleiben konstant), Verbindung bleibt offen, Bühnenabfragen bleiben im Sicherheitstakt (etwa 6 pro Minute), Server-Speicher wächst nach dem Einschwingen nicht mehr (Minute 5 bis 10 höchstens +30 MB).",
      minuten.every((x) => x.offeneStroeme === baseline && x.buehneAbfragen <= 8) &&
        (wachstumNachEinschwingen === null || wachstumNachEinschwingen <= 30),
      {
        rssStartMb: rssStart,
        rssMinute5Mb: rssAbMinute5[0] ?? null,
        rssEndMb: rssEnd,
        rssWachstumMb: wachstum,
        rssWachstumAbMinute5Mb: wachstumNachEinschwingen,
        buehneSumme,
      },
    );
  }

  check("SSE-Härtung: keine Seitenfehler auf TV und Handy.", pageErrors.length === 0, { pageErrors });
  await tvCtx.close();
  await phone.context().close();
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
  if (browser) await browser.close().catch(() => undefined);
}
await proxy?.schliessen().catch(() => undefined);
await kit.cleanup?.();

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.mkdirSync("tmp", { recursive: true });
fs.writeFileSync(
  path.join("tmp", LANG ? "sse-haerten-check-lang.json" : "sse-haerten-check.json"),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
