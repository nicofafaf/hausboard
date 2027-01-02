/**
 * W32 P3 / W33 P3: Messung fuer Lock-Owner, Heartbeat und nur eigene Locks
 * entfernen. Die Messung wird sowohl vom Einzel-Messskript als auch als
 * fester Bestandteil des Wellenberichts (`lockHeartbeat` in uebersicht.json)
 * benutzt.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { leseLast, zaehleEigeneBurner } from "./lastmessung.mjs";
import {
  PG_TEMPLATE_LOCK_HEARTBEAT_MS,
  PG_TEMPLATE_LOCK_MAX_MS,
  aktualisiereLockHeartbeat,
  gibLockFrei,
  istLockStale,
  leseLockOwner,
  raeumePgTemplatesAuf,
  schreibeLockOwner,
} from "./tv-check-env.mjs";

/** W33 P3: Kurzfassung der Messung fuer Bericht und Protokoll. */
export function lockHeartbeatKurz(ergebnis) {
  const herz = ergebnis?.heartbeat ?? null;
  const build = ergebnis?.build ?? null;
  const ok = Boolean(ergebnis?.ok);
  return {
    ok,
    deltaMs: Number.isFinite(Number(herz?.deltaMs)) ? Number(herz.deltaMs) : null,
    heartbeatVorher: herz?.vorher ?? null,
    heartbeatNachher: herz?.nachher ?? null,
    heartbeatMs: PG_TEMPLATE_LOCK_HEARTBEAT_MS,
    lockMaxMs: PG_TEMPLATE_LOCK_MAX_MS,
    buildDauerS: Number.isFinite(Number(build?.dauerS)) ? Number(build.dauerS) : null,
    ownerPid: herz?.pid ?? build?.ownerBeobachtet?.pid ?? null,
    ownerPidIstKind: build?.ownerBeobachtet?.pidIstKind ?? null,
    eigenOk: herz?.eigenOk ?? null,
    fremdOk: herz?.fremdOk ?? null,
    fremdUnveraendert: herz?.fremdUnveraendert ?? null,
    frischStale: ergebnis?.aufraeumen?.frischStale ?? null,
    altStale: ergebnis?.aufraeumen?.altStale ?? null,
    abgelaufenerLockOk: ergebnis?.abgelaufenerLock?.ok ?? null,
    buildHeartbeatOk: Boolean(ergebnis?.buildHeartbeat?.ok),
    buildHeartbeatAnzahl: Number(ergebnis?.buildHeartbeat?.anzahl) || 0,
    buildHeartbeatDeltaMs: Number.isFinite(Number(ergebnis?.buildHeartbeat?.builds?.at(-1)?.deltaMs))
      ? Number(ergebnis.buildHeartbeat.builds.at(-1).deltaMs)
      : null,
    buildHeartbeatMittelMs: Number.isFinite(Number(ergebnis?.buildHeartbeat?.mittelDeltaMs))
      ? Number(ergebnis.buildHeartbeat.mittelDeltaMs)
      : null,
    buildHeartbeatLastOk: Boolean(ergebnis?.buildHeartbeatLast?.ok),
    buildHeartbeatLastStufen: Array.isArray(ergebnis?.buildHeartbeatLast?.stufen)
      ? ergebnis.buildHeartbeatLast.stufen.map((s) => ({
          eigeneBurner: s.eigeneBurner,
          ok: Boolean(s.ok),
          mittelDeltaMs: s.mittelDeltaMs,
          minDeltaMs: s.minDeltaMs,
          maxDeltaMs: s.maxDeltaMs,
          spanneMs: s.spanneMs,
          abweichungMittelMs: s.abweichung?.mittelMs ?? null,
          abweichungProzent: s.abweichung?.prozent ?? null,
          last: s.last ?? null,
        }))
      : [],
    buildHeartbeatToleranz: ergebnis?.buildHeartbeatLast?.toleranzfenster ?? null,
    buildHeartbeatWarnungAnzahl: Number(ergebnis?.buildHeartbeatLast?.warnungAnzahl) || 0,
    buildHeartbeatWarnungen: Array.isArray(ergebnis?.buildHeartbeatLast?.warnungen)
      ? ergebnis.buildHeartbeatLast.warnungen
      : [],
    buildHeartbeatAusreisserStufen: Array.isArray(ergebnis?.buildHeartbeatLast?.ausreisserStufen)
      ? ergebnis.buildHeartbeatLast.ausreisserStufen
      : [],
  };
}

/** W34 P3: Eintrag fuer das Verlaufsprotokoll ueber mehrere Wellenlaeufe. */
export function lockHeartbeatVerlaufEintrag(kurz) {
  return {
    zeit: kurz?.zeit ?? new Date().toISOString(),
    ok: Boolean(kurz?.ok),
    deltaMs: Number.isFinite(Number(kurz?.deltaMs)) ? Number(kurz.deltaMs) : null,
    buildDeltaMs: Number.isFinite(Number(kurz?.buildDeltaMs ?? kurz?.buildHeartbeatDeltaMs))
      ? Number(kurz?.buildDeltaMs ?? kurz?.buildHeartbeatDeltaMs)
      : null,
    buildDauerS: Number.isFinite(Number(kurz?.buildDauerS)) ? Number(kurz.buildDauerS) : null,
    heartbeatMs: Number.isFinite(Number(kurz?.heartbeatMs)) ? Number(kurz.heartbeatMs) : null,
    abgelaufenerLockOk: kurz?.abgelaufenerLockOk ?? null,
    // W38 P1: Warnhistorie, Ausreisser-Stufen und Last je Stufe fuer den Wartrend.
    buildHeartbeatWarnungAnzahl: Number(kurz?.buildHeartbeatWarnungAnzahl) || 0,
    buildHeartbeatWarnungen: Array.isArray(kurz?.buildHeartbeatWarnungen) ? kurz.buildHeartbeatWarnungen : [],
    buildHeartbeatAusreisserStufen: Array.isArray(kurz?.buildHeartbeatAusreisserStufen)
      ? kurz.buildHeartbeatAusreisserStufen
      : [],
    buildHeartbeatToleranz: kurz?.buildHeartbeatToleranz ?? null,
    buildHeartbeatLast: Array.isArray(kurz?.buildHeartbeatLastStufen)
      ? kurz.buildHeartbeatLastStufen.map((s) => ({
          eigeneBurner: Math.max(0, Number(s?.eigeneBurner) || 0),
          ok: Boolean(s?.ok),
          mittelDeltaMs: Number.isFinite(Number(s?.mittelDeltaMs)) ? Number(s.mittelDeltaMs) : null,
          last: s?.last ?? null,
        }))
      : [],
  };
}

/** W38 P1: Warntrend ueber die Laeufe des Heartbeat-Verlaufs. */

/** W34 P3/W35 P1: Delta-Trend aus den letzten Verlaufseintraegen. */
export function lockHeartbeatTrend(verlauf, feld = "deltaMs") {
  const liste = Array.isArray(verlauf) ? verlauf : [];
  const deltas = liste.map((e) => Number(e?.[feld])).filter((n) => Number.isFinite(n));
  if (deltas.length < 2) return { trend: "zu-wenig-daten", aenderungMs: null, deltas };
  const vorher = deltas[deltas.length - 2];
  const letzter = deltas[deltas.length - 1];
  const aenderungMs = letzter - vorher;
  return {
    trend: aenderungMs > 0 ? "steigend" : aenderungMs < 0 ? "fallend" : "gleich",
    aenderungMs,
    deltas,
    vorher,
    letzter,
  };
}

/** W34 P3: Verlauf atomar fortschreiben (maximal 20 Laeufe). */
export function schreibeLockHeartbeatVerlauf(datei, eintrag, maxLaeufe = 20) {
  let laeufe = [];
  try {
    const alt = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(alt?.laeufe)) laeufe = alt.laeufe;
  } catch {
    laeufe = [];
  }
  laeufe.push(eintrag);
  let ausgelagert = [];
  if (laeufe.length > maxLaeufe) {
    ausgelagert = laeufe.slice(0, laeufe.length - maxLaeufe);
    laeufe = laeufe.slice(-maxLaeufe);
  }
  // W39 P1: aelteste Eintraege ab der Grenze in ein Jahresarchiv auslagern.
  const archivDir = path.join(path.dirname(datei), "archiv");
  const nachJahr = new Map();
  for (const e of ausgelagert) {
    const jahr = /^\d{4}/.test(String(e?.zeit ?? "")) ? String(e.zeit).slice(0, 4) : "unbekannt";
    if (!nachJahr.has(jahr)) nachJahr.set(jahr, []);
    nachJahr.get(jahr).push(e);
  }
  const archivDateien = [];
  for (const [jahr, neue] of [...nachJahr.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const ziel = path.join(archivDir, `lock-heartbeat-verlauf-${jahr}.json`);
    let vorhanden = [];
    try {
      const alt = JSON.parse(fs.readFileSync(ziel, "utf8"));
      if (Array.isArray(alt?.eintraege)) vorhanden = alt.eintraege;
    } catch {
      vorhanden = [];
    }
    const eintraege = [...vorhanden, ...neue];
    fs.mkdirSync(archivDir, { recursive: true });
    const tmpArchiv = `${ziel}.tmp-${process.pid}`;
    fs.writeFileSync(
      tmpArchiv,
      JSON.stringify(
        {
          hinweis: "W39 P1: Jahresarchiv der aus dem Heartbeat-Verlauf rotierten Eintraege.",
          jahr: /^\d{4}$/.test(jahr) ? Number(jahr) : jahr,
          eintraege,
        },
        null,
        2,
      ),
    );
    fs.renameSync(tmpArchiv, ziel);
    archivDateien.push(ziel);
  }
  const jahresArchiv = { dateien: archivDateien, anzahl: ausgelagert.length };
  const warnTrend = buildHeartbeatWarnTrend(laeufe);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis:
          "W35 P1: Verlauf des Lock-Heartbeats ueber die letzten Wellenlaeufe; Delta der Szenariomessung (deltaMs) und echtes Build-Delta (buildDeltaMs) samt Trend zum vorherigen Lauf. W38 P1: Warnhistorie, Ausreisser-Stufen und Last je Stufe mit Warntrend.",
        laeufe,
        warnTrend,
        jahresArchiv,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return {
    datei,
    laeufe: laeufe.length,
    verlauf: laeufe,
    trend: lockHeartbeatTrend(laeufe),
    buildTrend: lockHeartbeatTrend(laeufe, "buildDeltaMs"),
    warnTrend,
    archiviert: ausgelagert.length,
    jahresArchiv,
  };
}

/** W38 P1: Warnungen, Ausreisser-Stufen und Last ueber Wellen trenden. */
export function buildHeartbeatWarnTrend(verlauf) {
  const liste = Array.isArray(verlauf) ? verlauf : [];
  const warnungAnzahl = liste.map((e) => Math.max(0, Number(e?.buildHeartbeatWarnungAnzahl) || 0));
  const ausreisserStufen = liste.map((e) => (Array.isArray(e?.buildHeartbeatAusreisserStufen) ? e.buildHeartbeatAusreisserStufen : []));
  const lastJeLauf = liste.map((e) => {
    if (Array.isArray(e?.buildHeartbeatLast)) return e.buildHeartbeatLast;
    return [];
  });
  const letzte = liste.at(-1) ?? null;
  const letzteLast = Array.isArray(letzte?.buildHeartbeatLast) ? letzte.buildHeartbeatLast : [];
  return {
    laeufe: liste.length,
    warnungAnzahl,
    warnungSumme: warnungAnzahl.reduce((a, b) => a + b, 0),
    warnungMax: warnungAnzahl.length > 0 ? Math.max(...warnungAnzahl) : 0,
    warnungTrend: lockHeartbeatTrend(
      warnungAnzahl.map((n) => ({ warnungAnzahl: n })),
      "warnungAnzahl",
    ),
    warnungenLaeufe: warnungAnzahl.filter((n) => n > 0).length,
    letzteWarnungen: Array.isArray(letzte?.buildHeartbeatWarnungen) ? letzte.buildHeartbeatWarnungen : [],
    ausreisserStufen,
    letzteAusreisserStufen: Array.isArray(letzte?.buildHeartbeatAusreisserStufen)
      ? letzte.buildHeartbeatAusreisserStufen
      : [],
    lastJeLauf,
    letzteLast: letzteLast.length > 0 ? letzteLast : (letzte?.buildHeartbeatLast ?? null),
  };
}

/** W35 P1: Trend und Mittel ueber echte Build-Heartbeats mehrerer Builds. */
export function buildHeartbeatAusBeobachtungen(builds) {
  const liste = (Array.isArray(builds) ? builds : []).map((b) => ({
    ...b,
    deltaMs: Number(b?.deltaMs) || 0,
    buildDauerS: Number(b?.buildDauerS) || 0,
    heartbeatAnzahl: Number(b?.heartbeatAnzahl) || 0,
  }));
  const ok =
    liste.length >= 2 &&
    liste.every((b) => b.deltaMs > 0 && b.buildDauerS > 0 && b.heartbeatAnzahl >= 1);
  const deltas = liste.map((b) => b.deltaMs);
  const mittelDeltaMs = liste.length > 0 ? Math.round(deltas.reduce((a, b) => a + b, 0) / liste.length) : null;
  return {
    ok,
    anzahl: liste.length,
    builds: liste,
    deltas,
    mittelDeltaMs,
    minDeltaMs: liste.length > 0 ? Math.min(...deltas) : null,
    maxDeltaMs: liste.length > 0 ? Math.max(...deltas) : null,
    trend: lockHeartbeatTrend(liste.map((b) => ({ deltaMs: b.deltaMs }))),
  };
}

/** W36 P1: Laststufen fuer den echten Build-Heartbeat. */
export const BUILD_HEARTBEAT_LAST_STUFEN = [0, 4, 8];

/** W37 P1: 2 Builds im Standardlauf, 3 in der Einzelmessung; Ausreisser ab 30 % vom Stufenmittel. */
export const BUILD_HEARTBEAT_STANDARD_ANZAHL = 2;
export const BUILD_HEARTBEAT_EINZEL_ANZAHL = 3;
export const BUILD_HEARTBEAT_AUSREISSER_SCHWELLE_PROZENT = 30;

/** W36 P1/W37 P1: Toleranzfenster (Min/Max/Mittel), Abweichung je Laststufe und Ausreisser-Warnung. */
export function buildHeartbeatLastAuswertung(stufen = []) {
  const liste = Array.isArray(stufen) ? stufen : [];
  const ausgewertet = liste.map((s) => {
    const bew = buildHeartbeatAusBeobachtungen(s?.builds ?? []);
    const eigeneBurner = Math.max(0, Number(s?.eigeneBurner) || 0);
    const spanneMs = bew.anzahl > 0 && Number.isFinite(bew.maxDeltaMs) && Number.isFinite(bew.minDeltaMs)
      ? bew.maxDeltaMs - bew.minDeltaMs
      : null;
    const ausreisser = [];
    if (bew.mittelDeltaMs > 0) {
      for (const b of bew.builds) {
        const abw = Math.abs(b.deltaMs - bew.mittelDeltaMs) / bew.mittelDeltaMs * 100;
        if (abw > BUILD_HEARTBEAT_AUSREISSER_SCHWELLE_PROZENT) {
          ausreisser.push({ buildNr: b.buildNr, deltaMs: b.deltaMs, abweichungProzent: Math.round(abw * 10) / 10 });
        }
      }
    }
    const warnung = ausreisser.length > 0
      ? `Stufe ${eigeneBurner} (${eigeneBurner} eigene Burner): Ausreisser ${ausreisser.map((x) => `Build ${x.buildNr} (${x.deltaMs} ms, ${x.abweichungProzent} %)`).join(", ")}.`
      : null;
    return {
      eigeneBurner,
      ok: Boolean(bew.ok && s?.ok !== false),
      anzahl: bew.anzahl,
      builds: bew.builds,
      deltas: bew.deltas,
      mittelDeltaMs: bew.mittelDeltaMs,
      minDeltaMs: bew.minDeltaMs,
      maxDeltaMs: bew.maxDeltaMs,
      spanneMs,
      toleranz: { minMs: bew.minDeltaMs, maxMs: bew.maxDeltaMs, mittelMs: bew.mittelDeltaMs, spanneMs },
      ausreisser,
      warnung,
      last: s?.last ?? null,
    };
  });
  const baseline = ausgewertet.find((s) => s.eigeneBurner === 0) ?? ausgewertet[0] ?? null;
  for (const s of ausgewertet) {
    if (
      baseline &&
      Number.isFinite(baseline.mittelDeltaMs) &&
      Number.isFinite(s.mittelDeltaMs) &&
      Number.isFinite(baseline.minDeltaMs) &&
      Number.isFinite(s.minDeltaMs) &&
      Number.isFinite(baseline.maxDeltaMs) &&
      Number.isFinite(s.maxDeltaMs)
    ) {
      const mittelMs = s.mittelDeltaMs - baseline.mittelDeltaMs;
      s.abweichung = {
        mittelMs,
        minMs: s.minDeltaMs - baseline.minDeltaMs,
        maxMs: s.maxDeltaMs - baseline.maxDeltaMs,
        prozent: baseline.mittelDeltaMs > 0 ? Math.round((mittelMs / baseline.mittelDeltaMs) * 1000) / 10 : null,
      };
    } else {
      s.abweichung = null;
    }
  }
  const alleDeltas = ausgewertet.flatMap((s) => s.deltas);
  const summe = alleDeltas.reduce((a, b) => a + b, 0);
  const toleranzfenster = alleDeltas.length > 0
    ? {
        untenMs: Math.min(...alleDeltas),
        obenMs: Math.max(...alleDeltas),
        mittelMs: Math.round(summe / alleDeltas.length),
        spanneMs: Math.max(...alleDeltas) - Math.min(...alleDeltas),
      }
    : { untenMs: null, obenMs: null, mittelMs: null, spanneMs: null };
  const eindeutigeStufen = new Set(ausgewertet.map((s) => s.eigeneBurner));
  const ok =
    ausgewertet.length >= 2 &&
    eindeutigeStufen.size === ausgewertet.length &&
    ausgewertet.some((s) => s.eigeneBurner === 0) &&
    ausgewertet.every((s) => s.ok);
  const warnungen = ausgewertet.map((s) => s.warnung).filter(Boolean);
  const ausreisserStufen = ausgewertet.filter((s) => s.ausreisser.length > 0).map((s) => s.eigeneBurner);
  return {
    ok,
    anzahl: ausgewertet.length,
    buildsGesamt: alleDeltas.length,
    baselineEigeneBurner: baseline?.eigeneBurner ?? null,
    stufen: ausgewertet,
    toleranzfenster,
    abweichungJeStufe: ausgewertet.map((s) => ({ eigeneBurner: s.eigeneBurner, ...(s.abweichung ?? {}) })),
    ausreisserSchwelleProzent: BUILD_HEARTBEAT_AUSREISSER_SCHWELLE_PROZENT,
    ausreisserStufen,
    warnungAnzahl: warnungen.length,
    warnungen,
  };
}

/** W35 P1: Mehrere echte Template-Builds in frischen Caches messen. */
export async function messeBuildHeartbeats({
  root = process.cwd(),
  anzahl = 3,
  heartbeatMs = 250,
  eigeneBurner = 0,
  buildNrStart = 0,
} = {}) {
  const builds = [];
  const moduleUrl = pathToFileURL(path.join(root, "scripts", "lib", "tv-check-env.mjs")).href;
  const code = `import { waermePgTemplateVor } from ${JSON.stringify(moduleUrl)}; const r = await waermePgTemplateVor(); console.log(JSON.stringify(r));`;
  for (let i = 0; i < Math.max(1, Number(anzahl) || 3); i += 1) {
    const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "w35-build-hb-"));
    const t0 = Date.now();
    let owner = null;
    let letzteHeartbeat = 0;
    let herzschlaege = 0;
    try {
      const child = spawn(process.execPath, ["--input-type=module", "-e", code], {
        cwd: root,
        env: {
          ...process.env,
          HAUSBOARD_TV_DB_CACHE: cacheDir,
          HAUSBOARD_PG_TEMPLATE_LOCK_HEARTBEAT_MS: String(heartbeatMs),
        },
        stdio: ["ignore", "pipe", "pipe"],
      });
      child.stdout.resume();
      child.stderr.resume();
      const ende = new Promise((resolve) => child.on("close", (codeWert) => resolve(codeWert)));
      while (child.exitCode === null) {
        let eintraege = [];
        try {
          eintraege = fs.readdirSync(cacheDir, { withFileTypes: true });
        } catch {
          eintraege = [];
        }
        const lockEintrag = eintraege.find(
          (e) => e.isDirectory() && e.name.startsWith("hausboard-tv-db-template-") && e.name.endsWith(".lock"),
        );
        if (lockEintrag) {
          const o = leseLockOwner(path.join(cacheDir, lockEintrag.name));
          if (o) {
            if (!owner) {
              owner = { ...o, pidIstKind: o.pid === child.pid, lockName: lockEintrag.name };
              letzteHeartbeat = Number(o.heartbeatAt) || 0;
            }
            const hb = Number(o.heartbeatAt) || 0;
            if (hb > letzteHeartbeat) {
              herzschlaege += 1;
              letzteHeartbeat = hb;
            }
          }
        }
        await new Promise((r) => setTimeout(r, 30));
      }
      const kindExit = await ende;
      const locksNachBuild = fs.existsSync(cacheDir)
        ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && n.endsWith(".lock"))
        : [];
      const templatesNachBuild = fs.existsSync(cacheDir)
        ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && !n.endsWith(".lock") && !n.includes(".alt-"))
        : [];
      const buildDauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
      const deltaMs = owner ? Math.max(0, letzteHeartbeat - Number(owner.startedAt || 0)) : 0;
      builds.push({
        buildNr: buildNrStart + i + 1,
        eigeneBurner: Math.max(0, Number(eigeneBurner) || 0),
        buildDauerS,
        deltaMs,
        heartbeatAnzahl: herzschlaege,
        heartbeatMs,
        startedAt: owner?.startedAt ?? null,
        letzterHeartbeatAt: letzteHeartbeat || null,
        pid: owner?.pid ?? null,
        pidIstKind: owner?.pidIstKind ?? false,
        token: owner?.token ?? null,
        kindExit,
        locksNachBuild,
        templatesNachBuild,
        ok:
          kindExit === 0 &&
          Boolean(owner?.pidIstKind && owner?.token) &&
          deltaMs > 0 &&
          herzschlaege >= 1 &&
          locksNachBuild.length === 0,
      });
    } finally {
      fs.rmSync(cacheDir, { recursive: true, force: true });
    }
  }
  return { ...buildHeartbeatAusBeobachtungen(builds), heartbeatMs, root };
}

/** W36 P1: Echte Build-Heartbeats unter 0/4/8 eigenen Burnern messen. */
export async function messeBuildHeartbeatsLast({
  root = process.cwd(),
  stufen = BUILD_HEARTBEAT_LAST_STUFEN,
  anzahlProStufe = 3,
  heartbeatMs = 250,
} = {}) {
  const ergebnisse = [];
  let buildNrStart = 0;
  for (const stufeWert of stufen) {
    const stufe = Math.max(0, Number(stufeWert) || 0);
    const burner = [];
    let last = null;
    try {
      const lastVorher = leseLast();
      const eigeneVorher = zaehleEigeneBurner();
      for (let i = 0; i < stufe; i += 1) {
        const kind = spawn("yes", [], {
          cwd: root,
          env: { ...process.env, HAUSBOARD_BURNER: "1" },
          stdio: "ignore",
          detached: true,
        });
        kind.unref();
        burner.push(kind);
      }
      if (stufe > 0) await new Promise((r) => setTimeout(r, 800));
      const lastWaehrend = leseLast();
      const eigeneWaehrend = zaehleEigeneBurner();
      const bew = await messeBuildHeartbeats({
        root,
        anzahl: anzahlProStufe,
        heartbeatMs,
        eigeneBurner: stufe,
        buildNrStart,
      });
      buildNrStart += bew.anzahl;
      last = {
        vorher: lastVorher,
        waehrend: lastWaehrend,
        eigeneVorher,
        eigeneWaehrend,
      };
      ergebnisse.push({ eigeneBurner: stufe, builds: bew.builds, ok: bew.ok, last });
    } catch (error) {
      ergebnisse.push({
        eigeneBurner: stufe,
        builds: [],
        ok: false,
        last,
        fehler: String(error?.message ?? error).slice(0, 180),
      });
    } finally {
      for (const kind of burner) {
        try {
          if (kind.pid) process.kill(-kind.pid, "SIGKILL");
        } catch {
          try {
            kind.kill("SIGKILL");
          } catch {
            // Prozess schon beendet.
          }
        }
      }
      if (stufe > 0) await new Promise((r) => setTimeout(r, 500));
      const lastNachher = leseLast();
      const eigeneNachher = zaehleEigeneBurner();
      const passendeStufe = [...ergebnisse].reverse().find((e) => e.eigeneBurner === stufe);
      if (passendeStufe) {
        passendeStufe.last = {
          ...(passendeStufe.last ?? {}),
          nachher: lastNachher,
          eigeneNachher,
        };
      }
    }
  }
  const auswertung = buildHeartbeatLastAuswertung(ergebnisse);
  return { ...auswertung, heartbeatMs, root, anzahlProStufe };
}

/**
 * W34 P3: Echt abgelaufenen Lock pruefen: Erneuerung per Heartbeat muss
 * greifen, ein nicht erneuerter alter Lock wird aufgeraeumt und ein neuer
 * Besitzer kann den Pfad uebernehmen; der alte Lock bleibt nicht haengen.
 */
export function pruefeAbgelaufenenLock({ testDir = null, jetzt = Date.now() } = {}) {
  const eigenerOrdner = !testDir;
  const ordner = testDir || fs.mkdtempSync(path.join(os.tmpdir(), "w34-lock-abgelaufen-"));
  const lockName = "hausboard-tv-db-template-abgelaufen.lock";
  const lock = path.join(ordner, lockName);
  let ergebnis;
  try {
    const altStart = jetzt - PG_TEMPLATE_LOCK_MAX_MS - 5000;
    fs.mkdirSync(lock, { recursive: true });
    schreibeLockOwner(lock, { token: "alt", pid: 111, jetzt: altStart });
    const altZeit = new Date(altStart);
    fs.utimesSync(lock, altZeit, altZeit);
    const altStale = istLockStale(lock, jetzt);
    const erneuert = aktualisiereLockHeartbeat(lock, "alt", jetzt);
    const nachErneuerung = leseLockOwner(lock);
    const nachErneuerungStale = istLockStale(lock, jetzt);
    const heartbeatDeltaMs = Number(nachErneuerung?.heartbeatAt) - altStart;

    // Zweiter Teil: abgelaufenen Lock nicht erneuern -> er muss weg sein.
    schreibeLockOwner(lock, { token: "alt", pid: 111, jetzt: altStart });
    fs.utimesSync(lock, altZeit, altZeit);
    const entfernt = raeumePgTemplatesAuf({ tmpDir: ordner, jetzt });
    const altNochDa = fs.existsSync(lock);

    // Neuer Besitzer uebernimmt denselben Pfad und erneuert den Heartbeat.
    fs.mkdirSync(lock, { recursive: true });
    schreibeLockOwner(lock, { token: "neu", pid: 222, jetzt });
    const neuErneuert = aktualisiereLockHeartbeat(lock, "neu", jetzt + 1000);
    const neuOwner = leseLockOwner(lock);
    const neuStale = istLockStale(lock, jetzt + 1000);
    const altDarfNicht = aktualisiereLockHeartbeat(lock, "alt", jetzt + 2000);
    const neuEntfernt = gibLockFrei(lock, "neu");
    const neuNochDa = fs.existsSync(lock);
    ergebnis = {
      ok:
        altStale &&
        erneuert &&
        !nachErneuerungStale &&
        heartbeatDeltaMs === PG_TEMPLATE_LOCK_MAX_MS + 5000 &&
        entfernt.includes(lockName) &&
        !altNochDa &&
        neuErneuert &&
        Number(neuOwner?.heartbeatAt) === jetzt + 1000 &&
        !neuStale &&
        !altDarfNicht &&
        neuEntfernt &&
        !neuNochDa,
      altStale,
      erneuert,
      heartbeatDeltaMs,
      nachErneuerungStale,
      entfernt,
      altNochDa,
      neuErneuert,
      neuStale,
      neuNochDa,
    };
  } finally {
    fs.rmSync(lock, { recursive: true, force: true });
    if (eigenerOrdner) fs.rmSync(ordner, { recursive: true, force: true });
  }
  return ergebnis;
}

/**
 * Fuehrt die vollstaendige Messung aus:
 * 1. echter Template-Build in frischem Cache (Owner mit PID/Host/Token/Heartbeat),
 *    nach dem Build kein eigener Lock, 1 Template.
 * 2. Heartbeat: eigenes Token aktualisiert heartbeatAt, fremdes Token nicht.
 * 3. Freigabe/Aufraeumen: eigener Lock wird entfernt, fremder nicht; frische
 *    Heartbeats werden geschont, alte Locks entfernt.
 */
export async function messeLockHeartbeat({
  root = process.cwd(),
  out = null,
  anzahlBuildsProStufe = BUILD_HEARTBEAT_STANDARD_ANZAHL,
} = {}) {
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "w33-lock-cache-"));
  const t0 = Date.now();
  let ownerBeobachtet = null;
  let lockWaehrendBuild = null;
  let kindExit = null;
  let kindAusgabe = "";
  try {
    const modul = pathToFileURL(path.join(root, "scripts", "lib", "tv-check-env.mjs")).href;
    const code = `import { waermePgTemplateVor } from ${JSON.stringify(modul)}; const r = await waermePgTemplateVor(); console.log(JSON.stringify(r));`;
    const child = spawn(process.execPath, ["--input-type=module", "-e", code], {
      cwd: root,
      env: { ...process.env, HAUSBOARD_TV_DB_CACHE: cacheDir },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (b) => (kindAusgabe += b.toString("utf8")));
    child.stderr.on("data", (b) => (kindAusgabe += b.toString("utf8")));
    const ende = new Promise((resolve) => child.on("close", (codeWert) => resolve(codeWert)));
    while (child.exitCode === null) {
      let eintraege = [];
      try {
        eintraege = fs.readdirSync(cacheDir, { withFileTypes: true });
      } catch {
        eintraege = [];
      }
      for (const e of eintraege) {
        if (e.isDirectory() && e.name.startsWith("hausboard-tv-db-template-") && e.name.endsWith(".lock")) {
          const owner = leseLockOwner(path.join(cacheDir, e.name));
          if (owner) {
            lockWaehrendBuild = e.name;
            ownerBeobachtet = {
              ...owner,
              pidIstKind: owner.pid === child.pid,
              beobachtetMs: Date.now() - t0,
              lockName: e.name,
            };
          }
        }
      }
      if (ownerBeobachtet) break;
      await new Promise((r) => setTimeout(r, 30));
    }
    kindExit = await ende;
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    // Kein Loeschen vor der Auswertung; unten wird der Cache aufgeraeumt.
  }
  const locksNachBuild = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && n.endsWith(".lock"))
    : [];
  const templatesNachBuild = fs.existsSync(cacheDir)
    ? fs.readdirSync(cacheDir).filter((n) => n.startsWith("hausboard-tv-db-template-") && !n.endsWith(".lock") && !n.includes(".alt-"))
    : [];
  const buildDauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
  // W35 P1: zusaetzlich mehrere echte Builds mit Heartbeat-Kindprozess messen.
  // 250 ms Takt, damit das kurze Build-Fenster mehrere echte Herzschlaege und
  // unterschiedliche Deltas je nach Build-Dauer abbildet.
  // W36 P1/W37 P1: Im Standardlauf 2 echte Builds je Laststufe (6 statt 9),
  // damit der Wrapper unter dem Zeitlimit bleibt; die Einzelmessung nutzt
  // 3 Builds je Stufe (BUILD_HEARTBEAT_EINZEL_ANZAHL) fuer die Streuung.
  const buildHeartbeatLast = await messeBuildHeartbeatsLast({
    root,
    stufen: BUILD_HEARTBEAT_LAST_STUFEN,
    anzahlProStufe: anzahlBuildsProStufe,
    heartbeatMs: 250,
  });
  const buildHeartbeat = buildHeartbeatLast.stufen.find((s) => s.eigeneBurner === 0) ?? buildHeartbeatLast.stufen[0] ?? null;

  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), "w33-lock-test-"));
  let heartbeat = null;
  let freigabe = null;
  let aufraeumen = null;
  let abgelaufenerLock = null;
  try {
    const jetzt = 1_000_000;
    const lock = path.join(testDir, "hausboard-tv-db-template-hb.lock");
    fs.mkdirSync(lock);
    schreibeLockOwner(lock, { token: "eigen", pid: 4242, jetzt });
    const vorher = leseLockOwner(lock);
    const eigenOk = aktualisiereLockHeartbeat(lock, "eigen", jetzt + PG_TEMPLATE_LOCK_HEARTBEAT_MS);
    const nachher = leseLockOwner(lock);
    const fremdOk = aktualisiereLockHeartbeat(lock, "fremd", jetzt + PG_TEMPLATE_LOCK_HEARTBEAT_MS);
    heartbeat = {
      pid: vorher.pid,
      host: vorher.host,
      token: vorher.token,
      vorher: vorher.heartbeatAt,
      nachher: nachher.heartbeatAt,
      deltaMs: nachher.heartbeatAt - vorher.heartbeatAt,
      eigenOk,
      fremdOk,
      fremdUnveraendert: leseLockOwner(lock).heartbeatAt === nachher.heartbeatAt,
    };

    const eigenLock = path.join(testDir, "hausboard-tv-db-template-eigen.lock");
    fs.mkdirSync(eigenLock);
    schreibeLockOwner(eigenLock, { token: "eigen" });
    const fremdLock = path.join(testDir, "hausboard-tv-db-template-fremd.lock");
    fs.mkdirSync(fremdLock);
    schreibeLockOwner(fremdLock, { token: "fremd" });
    const eigenEntfernt = gibLockFrei(eigenLock, "eigen");
    const fremdEntfernt = gibLockFrei(fremdLock, "eigen");
    freigabe = {
      eigenEntfernt,
      eigenNochDa: fs.existsSync(eigenLock),
      fremdEntfernt,
      fremdNochDa: fs.existsSync(fremdLock),
    };
    fs.rmSync(lock, { recursive: true, force: true });

    const basis = Date.now();
    const frisch = path.join(testDir, "hausboard-tv-db-template-frisch.lock");
    fs.mkdirSync(frisch);
    schreibeLockOwner(frisch, { token: "frisch", jetzt: basis - 1000 });
    const alt = path.join(testDir, "hausboard-tv-db-template-alt.lock");
    fs.mkdirSync(alt);
    schreibeLockOwner(alt, { token: "alt", jetzt: basis - PG_TEMPLATE_LOCK_MAX_MS - 1000 });
    const frischStale = istLockStale(frisch, basis);
    const altStale = istLockStale(alt, basis);
    const entfernt = raeumePgTemplatesAuf({ tmpDir: testDir, jetzt: basis });
    aufraeumen = {
      lockMaxMs: PG_TEMPLATE_LOCK_MAX_MS,
      frischStale,
      altStale,
      frischNochDa: fs.existsSync(frisch),
      altNochDa: fs.existsSync(alt),
      entfernt,
    };
    freigabe.fremdNochDaNachAufraeumen = fs.existsSync(fremdLock) || entfernt.includes("hausboard-tv-db-template-fremd.lock");

    // W34 P3: echt abgelaufener Lock (frische mtime liegt um lockMax + 5 s zurueck).
    const abgelaufenOrdner = path.join(testDir, "abgelaufen");
    fs.mkdirSync(abgelaufenOrdner, { recursive: true });
    abgelaufenerLock = pruefeAbgelaufenenLock({ testDir: abgelaufenOrdner, jetzt: basis });
  } finally {
    fs.rmSync(testDir, { recursive: true, force: true });
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
  const ok =
    kindExit === 0 &&
    Boolean(ownerBeobachtet && ownerBeobachtet.pidIstKind && ownerBeobachtet.token && ownerBeobachtet.heartbeatAt > 0) &&
    locksNachBuild.length === 0 &&
    heartbeat?.eigenOk === true &&
    heartbeat?.nachher === heartbeat?.vorher + PG_TEMPLATE_LOCK_HEARTBEAT_MS &&
    heartbeat?.fremdOk === false &&
    heartbeat?.fremdUnveraendert === true &&
    freigabe?.eigenEntfernt === true &&
    freigabe?.eigenNochDa === false &&
    freigabe?.fremdEntfernt === false &&
    freigabe?.fremdNochDa === true &&
    aufraeumen?.frischStale === false &&
    aufraeumen?.altStale === true &&
    aufraeumen?.frischNochDa === true &&
    aufraeumen?.altNochDa === false &&
    abgelaufenerLock?.ok === true &&
    buildHeartbeat?.ok === true &&
    buildHeartbeatLast?.ok === true;
  const ergebnis = {
    ok,
    zeit: new Date().toISOString(),
    buildHeartbeat,
    buildHeartbeatLast,
    build: {
      kindExit,
      dauerS: buildDauerS,
      ownerBeobachtet,
      lockWaehrendBuild,
      locksNachBuild,
      templatesNachBuild,
      ausgabeEnde: kindAusgabe.trim().split("\n").slice(-2).join(" | "),
    },
    heartbeat,
    freigabe,
    aufraeumen,
    abgelaufenerLock,
  };
  if (out) {
    try {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(ergebnis, null, 2));
    } catch {
      // Ein Protokoll-Schreibfehler darf die Messung nicht kippen.
    }
  }
  return ergebnis;
}
