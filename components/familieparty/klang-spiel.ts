"use client";

import type { KlangArt } from "@/lib/familieparty/klang";

/**
 * Alle Geräusche im Browser: Oszillator, Rauschen, Hüllkurven.
 *
 * Kein Sample, keine Datei, keine Lizenz. Ein gemeinsamer Kontext, ein leiser
 * Master; der Grundteppich liegt darunter und hebt sich am Wendepunkt.
 * Ohne Nutzergeste bleibt alles still, der Bildschirm trägt weiter.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rauschen: AudioBuffer | null = null;
let teppich: { gain: GainNode; stoppen: () => void } | null = null;

/** Beweisliste für Dev-Route und QA: was wurde wann gespielt. */
export const klangSpuren: { art: KlangArt; at: number }[] = [];
const MAX_SPUREN = 400;

export function klangBereit(): boolean {
  return ctx !== null && ctx.state === "running";
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      const puffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
      const daten = puffer.getChannelData(0);
      for (let index = 0; index < daten.length; index += 1) {
        // Deterministisches Rauschen: gleicher Klang bei jedem Lauf.
        daten[index] = Math.sin(index * 12.9898) * 0.6 + Math.sin(index * 78.233) * 0.4;
      }
      rauschen = puffer;
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Nach einer Nutzergeste aufrufen; legt Kontext und Teppich an. */
export function klangStarten(): void {
  const context = audio();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  teppichStarten(context);
  merken();
}

export function klangStoppen(): void {
  teppich?.stoppen();
  teppich = null;
  merken();
}

/** Wendepunkt: der Teppich wird hörbar höher, ohne laut zu werden. */
export function teppichHoehe(hoch: boolean): void {
  if (!teppich || !ctx) return;
  teppich.gain.gain.cancelScheduledValues(ctx.currentTime);
  teppich.gain.gain.setTargetAtTime(hoch ? 0.05 : 0.02, ctx.currentTime, 0.4);
}

function teppichStarten(context: AudioContext): void {
  if (teppich || !master) return;
  const gain = context.createGain();
  gain.gain.value = 0.02;
  gain.connect(master);
  const nodes: OscillatorNode[] = [];
  for (const [frequenz, type] of [
    [55, "sine"],
    [82.5, "sine"],
    [110, "triangle"],
  ] as const) {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequenz;
    // Ganz langsame Schwebung: der Teppich atmet, statt zu piepen.
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    lfo.frequency.value = 0.07 + frequenz / 4000;
    lfoGain.gain.value = 0.6;
    lfo.connect(lfoGain).connect(osc.frequency);
    lfo.start();
    osc.connect(gain);
    osc.start();
    nodes.push(osc, lfo);
  }
  teppich = {
    gain,
    stoppen: () => {
      for (const node of nodes) {
        try {
          node.stop();
        } catch {
          // Schon gestoppt.
        }
      }
      gain.disconnect();
    },
  };
}

function merken(): void {
  if (typeof window === "undefined") return;
  const ziel = window as unknown as { __fpKlang?: { art: KlangArt; at: number }[] };
  ziel.__fpKlang = klangSpuren;
}

function spur(art: KlangArt): void {
  klangSpuren.push({ art, at: Math.round(performance.now()) });
  if (klangSpuren.length > MAX_SPUREN) klangSpuren.splice(0, klangSpuren.length - MAX_SPUREN);
  merken();
}

function huelle(
  context: AudioContext,
  start: number,
  dauer: number,
  lautstaerke: number,
): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(lautstaerke, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dauer);
  gain.connect(master ?? context.destination);
  return gain;
}

function ton(
  context: AudioContext,
  typ: OscillatorType,
  frequenz: number,
  start: number,
  dauer: number,
  lautstaerke: number,
  ziel?: number,
): void {
  const osc = context.createOscillator();
  osc.type = typ;
  osc.frequency.setValueAtTime(frequenz, start);
  if (ziel !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, ziel), start + dauer);
  }
  osc.connect(huelle(context, start, dauer, lautstaerke));
  osc.start(start);
  osc.stop(start + dauer + 0.02);
}

function klicken(
  context: AudioContext,
  start: number,
  frequenz: number,
  dauer: number,
  lautstaerke: number,
): void {
  ton(context, "square", frequenz, start, dauer, lautstaerke, frequenz * 0.7);
}

function rauschKlang(
  context: AudioContext,
  start: number,
  dauer: number,
  lautstaerke: number,
  filterVon: number,
  filterBis: number,
): void {
  if (!rauschen) return;
  const quelle = context.createBufferSource();
  quelle.buffer = rauschen;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.9;
  filter.frequency.setValueAtTime(filterVon, start);
  filter.frequency.exponentialRampToValueAtTime(filterBis, start + dauer);
  quelle.connect(filter).connect(huelle(context, start, dauer, lautstaerke));
  quelle.start(start);
  quelle.stop(start + dauer + 0.02);
}

/** Ein Klang je Ereignis; jede Art hat eine eigene Farbe. */
export function spieleKlang(art: KlangArt, stufe = 0): void {
  const context = audio();
  if (!context || context.state !== "running") return;
  const now = context.currentTime + 0.01;
  spur(art);
  switch (art) {
    case "wurf":
      // Würfelrasseln: Rauschen plus drei harte Klacken.
      rauschKlang(context, now, 0.22, 0.05, 900, 2600);
      for (let index = 0; index < 3; index += 1) {
        klicken(context, now + index * 0.07, 420 + index * 90, 0.03, 0.05);
      }
      break;
    case "schritt":
      // Leiser Schritt: kurzer, dumpfer Tick.
      ton(context, "triangle", 190 + (stufe % 3) * 12, now, 0.05, 0.035, 120);
      break;
    case "taler": {
      // Taler steigen: jede Münze einen halben Ton höher.
      const frequenz = 700 * Math.pow(2, Math.min(6, stufe) / 12);
      ton(context, "sine", frequenz, now, 0.16, 0.07, frequenz);
      ton(context, "sine", frequenz * 2.02, now, 0.11, 0.03);
      break;
    }
    case "schluessel":
      // Metall: zwei scharfe, hohe Töne mit schnellem Abfall.
      klicken(context, now, 1480, 0.09, 0.045);
      klicken(context, now + 0.03, 2210, 0.14, 0.03);
      break;
    case "karte":
      // Papier: gefiltertes Rauschen, das nach oben wischt.
      rauschKlang(context, now, 0.2, 0.05, 700, 3200);
      break;
    case "aussetzen":
      // Tief und lang: der Zug fällt aus.
      ton(context, "sine", 150, now, 0.4, 0.09, 62);
      ton(context, "triangle", 96, now + 0.02, 0.42, 0.05, 48);
      break;
    case "zoll":
      // Kurbel: fünf kurze Klicks, dann ein dumpfer Schluss.
      for (let index = 0; index < 5; index += 1) {
        klicken(context, now + index * 0.055, 680 - index * 40, 0.025, 0.04);
      }
      ton(context, "triangle", 180, now + 0.3, 0.18, 0.06, 110);
      break;
    case "duell":
      // Zwei Stöße: Ansage und Antwort.
      ton(context, "sawtooth", 330, now, 0.12, 0.04, 300);
      ton(context, "sawtooth", 247, now + 0.14, 0.14, 0.04, 210);
      break;
    case "schleuse":
      // Drei Töne aufwärts: das Tor öffnet sich.
      [523, 659, 784].forEach((frequenz, index) => {
        ton(context, "sine", frequenz, now + index * 0.09, 0.34, 0.05);
      });
      break;
    default:
      break;
  }
}

/** Für die Beweisführung: Zählung je Art, ohne DOM. */
export function klangZaehler(): Record<string, number> {
  const zaehler: Record<string, number> = {};
  for (const eintrag of klangSpuren) zaehler[eintrag.art] = (zaehler[eintrag.art] ?? 0) + 1;
  return zaehler;
}

merken();
