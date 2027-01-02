#!/usr/bin/env node
/**
 * W29 P2: Laengere Host-Last-Reihe (190 s, 10-s-Proben) mit 12 eigenen Burnern,
 * 8 Nachfahren als Harness-Last und gezielten Fremd-Burner-Spitzen.
 * Vergleicht 1-min-Fremdlast > 14 (2 Proben), Momentan-Fremdlast > 20 (3 Proben)
 * mit Harness-Abzug und ohne Harness-Abzug.
 * Aufruf: node scripts/w29-p2-kalibrierung.mjs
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
import { analysiereKalibrierung } from "./lib/momentan-kalibrierung.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = "/tmp/w29-p2-kalibrierung.json";
const eigenePids = [];
const harness = [];
const fremdPids = [];
let aktuellerFremd = 0;

function starteYes(pids, markiert, anzahl) {
  // Eigene und fremde Burner werden per Shell im Hintergrund gestartet und
  // sind danach keine Nachfahren dieses Skripts (sonst zaehlt sie der
  // Harness-Abzug als Messwerkzeug).
  for (let i = 0; i < anzahl; i += 1) {
    const befehl = `${markiert ? "HAUSBOARD_BURNER=1 " : ""}yes >/dev/null & echo $!`;
    const sh = spawn("sh", ["-c", befehl], { env: process.env, stdio: ["ignore", "pipe", "ignore"] });
    let aus = "";
    sh.stdout.on("data", (d) => (aus += String(d)));
    sh.on("close", () => {
      const pid = Number(String(aus).trim());
      if (Number.isFinite(pid) && pid > 0) pids.push(pid);
    });
  }
}

function starteHarness(anzahl) {
  // Harness-Last sind echte Nachfahren dieses Skripts; nur so zaehlt sie
  // zaehleRunnableBaum als Messwerkzeug.
  for (let i = 0; i < anzahl; i += 1) {
    const p = spawn("yes", [], { env: process.env, stdio: "ignore" });
    harness.push(p);
  }
}

function starteFremd(anzahl) {
  aktuellerFremd = anzahl;
  starteYes(fremdPids, false, anzahl);
}

function stoppeFremd() {
  aktuellerFremd = 0;
  for (const pid of fremdPids.splice(0)) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // egal
    }
  }
}

const proben = [];
const t0 = Date.now();
function probe() {
  const tMs = Date.now() - t0;
  const eigene = zaehleEigeneBurner();
  const runnable = leseMomentanLast();
  const harnessAnzahl = zaehleRunnableBaum(process.pid);
  const punkt = lastProbePunkt(tMs, leseLast(), eigene, runnable, harnessAnzahl);
  const r = Math.round((Number(runnable) || 0) * 100) / 100;
  const ohne = Math.max(0, r - Number(eigene || 0));
  const mit = Math.max(0, punkt.momentan?.fremd ?? 0);
  proben.push({
    tMs: Math.round(tMs),
    lastFremd: punkt.last?.fremd ?? 0,
    eigene: punkt.last?.eigen ?? 0,
    runnable: r,
    harness: punkt.harness ?? 0,
    momentanMit: mit,
    momentanOhne: Number(ohne.toFixed(2)),
    fremdBurner: aktuellerFremd,
  });
  console.log(
    `t=${Math.round(tMs / 1000)}s lastFremd=${punkt.last?.fremd} runnable=${r} harness=${punkt.harness} ` +
      `momentanMit=${mit} momentanOhne=${ohne.toFixed(1)} fremd=${aktuellerFremd}`,
  );
}

async function bis(sekunde) {
  const rest = t0 + sekunde * 1000 - Date.now();
  if (rest > 0) await sleep(rest);
}

try {
  starteYes(eigenePids, true, 12);
  starteHarness(8);
  await bis(1);
  probe();
  // Phase A: 16 Fremd-Burner + 8 Harness, 5-45 s.
  await bis(5);
  starteFremd(16);
  for (const s of [10, 20, 30, 40]) {
    await bis(s);
    probe();
  }
  await bis(45);
  stoppeFremd();
  for (const s of [50, 60]) {
    await bis(s);
    probe();
  }
  // Phase B: echte Spitze 24 Fremd-Burner, 65-115 s.
  await bis(65);
  starteFremd(24);
  for (const s of [70, 80, 90, 100, 110]) {
    await bis(s);
    probe();
  }
  await bis(115);
  stoppeFremd();
  for (const s of [120, 130]) {
    await bis(s);
    probe();
  }
  // Phase C: zweite echte Spitze 24 Fremd-Burner, 135-185 s.
  await bis(135);
  starteFremd(24);
  for (const s of [140, 150, 160, 170, 180]) {
    await bis(s);
    probe();
  }
  await bis(185);
  stoppeFremd();
  await bis(190);
  probe();
  const analyse = analysiereKalibrierung(proben);
  const bericht = {
    ok:
      analyse.kriterien.momentan20_3MitAbzug.ausgeloest === true &&
      analyse.kriterien.momentan20_3OhneAbzug.ausgeloest === true &&
      analyse.kriterien.fremd14_2.ausgeloest === true &&
      analyse.kriterien.momentan20_3OhneAbzug.stelle.index < analyse.kriterien.momentan20_3MitAbzug.stelle.index,
    beschreibung: {
      eigene: 12,
      harness: 8,
      fremd16: "5-45 s",
      fremd24_1: "65-115 s",
      fremd24_2: "135-185 s",
      probeMs: 10000,
    },
    analyse,
    proben,
  };
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.log("ANALYSE", JSON.stringify(analyse));
  console.log(`Bericht: ${OUT}, ok=${bericht.ok}`);
  process.exitCode = bericht.ok ? 0 : 1;
} catch (error) {
  console.error(String(error?.stack ?? error));
  process.exitCode = 1;
} finally {
  stoppeFremd();
  for (const pid of eigenePids) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // egal
    }
  }
  for (const p of harness) {
    try {
      p.kill("SIGKILL");
    } catch {
      // egal
    }
  }
  await sleep(500);
}
