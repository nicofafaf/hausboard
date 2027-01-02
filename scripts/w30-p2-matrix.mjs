#!/usr/bin/env node
/**
 * W30 P2: Matrix Harness 4/8/12 x Fremdlast 12/16/20/24.
 * 12 eigene Burner laufen durchgehend; je Phase 3 Proben im 10-s-Takt
 * (30 s) mit exakt eingestellter Harness- und Fremdlast.
 * Aufruf: node scripts/w30-p2-matrix.mjs
 */
import fs from "node:fs";
import { spawn } from "node:child_process";
import {
  leseLast,
  leseMomentanLast,
  zaehleEigeneBurner,
  zaehleRunnableBaum,
  lastProbePunkt,
} from "./lib/lastmessung.mjs";
import { werteMatrixAus } from "./lib/momentan-matrix.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = "/tmp/w30-p2-matrix.json";
const eigenePids = [];
let harness = [];
let fremdPids = [];
const proben = [];

function starteHintergrund(anzahl, markiert, ziel) {
  for (let i = 0; i < anzahl; i += 1) {
    const befehl = `${markiert ? "HAUSBOARD_BURNER=1 " : ""}yes >/dev/null & echo $!`;
    const sh = spawn("sh", ["-c", befehl], { env: process.env, stdio: ["ignore", "pipe", "ignore"] });
    let aus = "";
    sh.stdout.on("data", (d) => (aus += String(d)));
    sh.on("close", () => {
      const pid = Number(String(aus).trim());
      if (Number.isFinite(pid) && pid > 0) ziel.push(pid);
    });
  }
}

function stoppe(pids, prozessKinder = false) {
  for (const p of pids.splice(0)) {
    try {
      if (prozessKinder) p.kill("SIGKILL");
      else process.kill(p, "SIGKILL");
    } catch {
      // egal
    }
  }
}

function setzeHarness(anzahl) {
  stoppe(harness, true);
  harness = [];
  for (let i = 0; i < anzahl; i += 1) {
    harness.push(spawn("yes", [], { env: process.env, stdio: "ignore" }));
  }
}

function setzeFremd(anzahl) {
  stoppe(fremdPids);
  fremdPids = [];
  starteHintergrund(anzahl, false, fremdPids);
}

function probe(phase, harnessSoll, fremdSoll) {
  const tMs = Date.now() - t0;
  const eigene = zaehleEigeneBurner();
  const runnable = leseMomentanLast();
  const harnessAnzahl = zaehleRunnableBaum(process.pid);
  const punkt = lastProbePunkt(tMs, leseLast(), eigene, runnable, harnessAnzahl);
  const r = Math.round((Number(runnable) || 0) * 100) / 100;
  const ohne = Math.max(0, r - Number(eigene || 0));
  const mit = Math.max(0, punkt.momentan?.fremd ?? 0);
  proben.push({
    phase,
    harnessSoll,
    fremdSoll,
    tMs: Math.round(tMs),
    lastFremd: punkt.last?.fremd ?? 0,
    eigene: punkt.last?.eigen ?? 0,
    runnable: r,
    harness: punkt.harness ?? 0,
    momentanMit: mit,
    momentanOhne: Number(ohne.toFixed(2)),
  });
  console.log(
    `Phase ${phase} H${harnessSoll}/F${fremdSoll} t=${Math.round(tMs / 1000)}s lastFremd=${punkt.last?.fremd} ` +
      `runnable=${r} harness=${punkt.harness} mit=${mit} ohne=${ohne.toFixed(1)}`,
  );
}

const t0 = Date.now();
try {
  starteHintergrund(12, true, eigenePids);
  await sleep(1200);
  let phase = 0;
  for (const harnessSoll of [4, 8, 12]) {
    for (const fremdSoll of [12, 16, 20, 24]) {
      phase += 1;
      setzeHarness(harnessSoll);
      setzeFremd(fremdSoll);
      await sleep(1200);
      probe(phase, harnessSoll, fremdSoll);
      await sleep(10000);
      probe(phase, harnessSoll, fremdSoll);
      await sleep(10000);
      probe(phase, harnessSoll, fremdSoll);
    }
  }
  const analyse = werteMatrixAus(proben);
  const bericht = {
    ok:
      analyse.zusammenfassung.mitAbzug.ausloesungen === 3 &&
      analyse.zusammenfassung.mitAbzug.hoechsteFremdOhneAusloesung === 20 &&
      analyse.zusammenfassung.mitAbzug.kleinsteFremdMitAusloesung === 24,
    beschreibung: { eigene: 12, harness: [4, 8, 12], fremd: [12, 16, 20, 24], probenJePhase: 3, probeMs: 10000 },
    analyse,
    proben,
  };
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.log("ANALYSE", JSON.stringify(analyse.zusammenfassung));
  console.log(`Bericht: ${OUT}, ok=${bericht.ok}`);
  process.exitCode = bericht.ok ? 0 : 1;
} catch (error) {
  console.error(String(error?.stack ?? error));
  process.exitCode = 1;
} finally {
  stoppe(fremdPids);
  stoppe(eigenePids);
  stoppe(harness, true);
  await sleep(500);
}
