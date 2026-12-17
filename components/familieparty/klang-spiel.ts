"use client";

import {
  KLANG_ARTEN,
  KLANG_LABEL,
  klangPlan,
  type KlangArt,
} from "@/lib/familieparty/klang";
import {
  AUDIO_CLIPS,
  TROST_SCHRITTE,
  TROST_TAKT_MS,
  klangDatei,
  type AudioClipId,
} from "@/lib/familieparty/audio-matrix";
import { baueZugSequenz } from "@/lib/familieparty/zug-sequenz";

/**
 * Alle Geräusche im Browser.
 *
 * Welle L: Die zwölf Klangarten spielen echte CC0-Dateien aus
 * `public/assets/familieparty/audio/` (OGG, für Safari MP3). Die alte
 * WebAudio-Synthese bleibt als Fallback, wenn eine Datei nicht läd oder
 * der Browser sie nicht dekodieren kann. Ein gemeinsamer Kontext, ein leiser
 * Master; der Grundteppich liegt darunter und hebt sich am Wendepunkt.
 * Ohne Nutzergeste bleibt alles still, der Bildschirm trägt weiter.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let pegelDaten: Float32Array<ArrayBuffer> | null = null;
let rauschen: AudioBuffer | null = null;
let teppich: { gain: GainNode; stoppen: () => void } | null = null;
const dateiPuffer = new Map<AudioClipId, Promise<AudioBuffer | null>>();
const aktiveDateien = new Set<AudioBufferSourceNode>();
let rhythmusQuelle: AudioBufferSourceNode | null = null;
let rhythmusSoll = false;
let trostTimer: number[] = [];

/** Beweisliste für Dev-Route und QA: was wurde wann gespielt. */
export const klangSpuren: { art: KlangArt; at: number; clip?: AudioClipId }[] = [];
const MAX_SPUREN = 400;

function dateiFormat(): "ogg" | "mp3" {
  if (typeof document === "undefined") return "ogg";
  try {
    const probe = document.createElement("audio");
    return probe.canPlayType('audio/ogg; codecs="vorbis"') ? "ogg" : "mp3";
  } catch {
    return "mp3";
  }
}

function dateiUrl(clipId: AudioClipId): string {
  const clip = AUDIO_CLIPS[clipId];
  return dateiFormat() === "ogg" ? clip.ogg : clip.mp3;
}

function ladePuffer(context: AudioContext, clipId: AudioClipId): Promise<AudioBuffer | null> {
  const vorhanden = dateiPuffer.get(clipId);
  if (vorhanden) return vorhanden;
  const versuch = (async () => {
    try {
      const antwort = await fetch(dateiUrl(clipId));
      if (!antwort.ok) return null;
      const roh = await antwort.arrayBuffer();
      return await new Promise<AudioBuffer | null>((resolve) => {
        try {
          context.decodeAudioData(roh, (puffer) => resolve(puffer), () => resolve(null));
        } catch {
          resolve(null);
        }
      });
    } catch {
      return null;
    }
  })();
  dateiPuffer.set(clipId, versuch);
  return versuch;
}

/**
 * Spielt einen Clip aus der Audio-Matrix. Liefert `false`, wenn die Datei
 * nicht geladen oder dekodiert werden konnte; dann greift die Synthese.
 */
export function spieleClip(clipId: AudioClipId): Promise<boolean> {
  const context = audio();
  if (!context || !master) return Promise.resolve(false);
  const ziel = master;
  return ladePuffer(context, clipId).then((puffer) => {
    if (!puffer || ctx !== context || context.state !== "running") return false;
    try {
      const quelle = context.createBufferSource();
      quelle.buffer = puffer;
      quelle.loop = Boolean(AUDIO_CLIPS[clipId].loop);
      quelle.connect(ziel);
      aktiveDateien.add(quelle);
      quelle.onended = () => aktiveDateien.delete(quelle);
      quelle.start();
      return true;
    } catch {
      return false;
    }
  });
}

export function klangBereit(): boolean {
  return ctx !== null && ctx.state === "running";
}

/** RMS-Pegel am Ausgang; null bedeutet: kein Audio oder noch kein Ton. */
export function klangPegel(): number {
  if (!analyser || !ctx || ctx.state !== "running") return 0;
  if (!pegelDaten || pegelDaten.length !== analyser.fftSize) {
    pegelDaten = new Float32Array(analyser.fftSize);
  }
  analyser.getFloatTimeDomainData(pegelDaten);
  let summe = 0;
  for (const wert of pegelDaten) summe += wert * wert;
  return Math.sqrt(summe / pegelDaten.length);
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
      analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.2;
      master.connect(analyser);
      analyser.connect(ctx.destination);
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
export function klangStarten(mitTeppich = true): void {
  const context = audio();
  if (!context) return;
  if (context.state === "suspended") void context.resume();
  if (mitTeppich) teppichStarten(context);
  merken();
}

/** „Ton aus“: Teppich, Clips und Kontext schließen, damit wirklich nichts nachklingt. */
export function klangStoppen(): void {
  teppich?.stoppen();
  teppich = null;
  rhythmusSoll = false;
  for (const quelle of aktiveDateien) {
    try {
      quelle.stop();
    } catch {
      // Schon gestoppt.
    }
  }
  aktiveDateien.clear();
  try {
    rhythmusQuelle?.stop();
  } catch {
    // Schon gestoppt.
  }
  rhythmusQuelle = null;
  for (const timer of trostTimer) window.clearTimeout(timer);
  trostTimer = [];
  dateiPuffer.clear();
  const context = ctx;
  ctx = null;
  master = null;
  analyser = null;
  pegelDaten = null;
  rauschen = null;
  if (context) {
    try {
      void context.close();
    } catch {
      // Schon geschlossen.
    }
  }
  merken();
}

/** A-12: 10-s-Loop des Minispiel-Rhythmus, leise unter dem Master. */
export function rhythmusStarten(): void {
  const context = audio();
  if (!context || !master) return;
  rhythmusSoll = true;
  if (rhythmusQuelle) return;
  if (context.state === "suspended") void context.resume();
  const ziel = master;
  void ladePuffer(context, "rhythmus-loop-01").then((puffer) => {
    if (!puffer || !rhythmusSoll || ctx !== context || !ziel || context.state !== "running") return;
    if (rhythmusQuelle) return;
    const quelle = context.createBufferSource();
    quelle.buffer = puffer;
    quelle.loop = true;
    quelle.connect(ziel);
    rhythmusQuelle = quelle;
    quelle.start();
  });
}

export function rhythmusStoppen(): void {
  rhythmusSoll = false;
  try {
    rhythmusQuelle?.stop();
  } catch {
    // Schon gestoppt.
  }
  rhythmusQuelle = null;
}

/** A-09: UI-Klick für Fokus und Bestätigen. */
export function spieleUiKlick(art: "fokus" | "bestaetigen"): void {
  const context = audio();
  if (!context || context.state !== "running") return;
  const clipId: AudioClipId = art === "fokus" ? "ui-klick-01" : "ui-klick-02";
  void spieleClip(clipId).then((ok) => {
    if (!ok && ctx === context) spieleSynthese(context, "gabelung", 0);
  });
}

/** A-11: Verlierer-Trost, sechs Punkte in zwei Schritten zu je drei Tönen. */
export function spieleTrost(): void {
  if (typeof window === "undefined") return;
  for (const timer of trostTimer) window.clearTimeout(timer);
  trostTimer = [];
  const context = audio();
  if (!context || context.state !== "running") return;
  let bei = 0;
  TROST_SCHRITTE.forEach((schritt, s) => {
    schritt.forEach((clipId, p) => {
      const zeit = s * TROST_TAKT_MS.schritt + p * TROST_TAKT_MS.punkt;
      trostTimer.push(
        window.setTimeout(() => {
          if (ctx === context) void spieleClip(clipId);
        }, zeit),
      );
    });
    bei += schritt.length;
  });
  if (bei === 0) return;
}

/** Bricht laufende Trost-Töne ab (z. B. wenn der Ergebnis-Screen wechselt). */
export function trostStoppen(): void {
  if (typeof window === "undefined") return;
  for (const timer of trostTimer) window.clearTimeout(timer);
  trostTimer = [];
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
  const ziel = window as unknown as {
    __fpKlang?: { art: KlangArt; at: number }[];
    __fpKlangState?: () => { state: string; rms: number };
  };
  ziel.__fpKlang = klangSpuren;
  ziel.__fpKlangState = () => ({ state: ctx?.state ?? "closed", rms: klangPegel() });
}

function spur(art: KlangArt, clip?: AudioClipId): void {
  klangSpuren.push({ art, at: Math.round(performance.now()), clip });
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

/** Ein Klang je Ereignis: erst die echte Datei, Synthese nur als Fallback. */
export function spieleKlang(art: KlangArt, stufe = 0): void {
  const context = audio();
  if (!context) return;
  if (context.state === "suspended") {
    // Der erste Klick darf den Ton nicht verschlucken.
    void context.resume().then(() => {
      if (context.state === "running") spieleKlang(art, stufe);
    });
    return;
  }
  if (context.state !== "running") return;
  const clipId = klangDatei(art, stufe);
  spur(art, clipId);
  void spieleClip(clipId).then((ok) => {
    if (!ok && ctx === context && context.state === "running") {
      spieleSynthese(context, art, stufe);
    }
  });
}

/** Alte WebAudio-Synthese; greift nur, wenn eine Tondatei fehlt oder scheitert. */
function spieleSynthese(context: AudioContext, art: KlangArt, stufe = 0): void {
  const now = context.currentTime + 0.01;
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
    case "shop":
      // Zwei helle Glocken: die Ware liegt bereit.
      ton(context, "triangle", 660, now, 0.18, 0.05);
      ton(context, "triangle", 880, now + 0.12, 0.22, 0.045);
      ton(context, "sine", 1320, now + 0.12, 0.18, 0.02);
      break;
    case "gabelung":
      // Zwei Wege: ein Ton teilt sich nach oben und unten.
      ton(context, "triangle", 392, now, 0.16, 0.05);
      ton(context, "triangle", 523, now + 0.1, 0.2, 0.04);
      ton(context, "triangle", 330, now + 0.1, 0.2, 0.035);
      break;
    case "handkarte":
      // Papier in der Hand: kurzer Wisch, dann ein weicher Ton.
      rauschKlang(context, now, 0.12, 0.035, 1800, 900);
      ton(context, "triangle", 740, now + 0.04, 0.12, 0.04, 620);
      break;
    default:
      break;
  }
}

let testOverlay: HTMLElement | null = null;
let testTimers: number[] = [];
let testEsc: ((event: KeyboardEvent) => void) | null = null;

function testSchliessen(): void {
  for (const timer of testTimers) window.clearTimeout(timer);
  testTimers = [];
  if (testEsc) window.removeEventListener("keydown", testEsc);
  testEsc = null;
  testOverlay?.remove();
  testOverlay = null;
  klangStoppen();
}

/**
 * Prüfmodus für die Familie: `?klangtest=1` an TV- oder Handy-Spielseite.
 * Zwölf Knöpfe für die Einzelprobe, ein Knopf für eine echte Zugfolge.
 */
export function klangTestStarten(): void {
  if (typeof document === "undefined" || testOverlay) return;

  const overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Klangprüfung");
  overlay.style.cssText = [
    "position:fixed",
    "inset:0",
    "z-index:9999",
    "overflow:auto",
    "background:rgba(11,13,16,0.97)",
    "color:#f2efe9",
    "padding:24px",
    "font-family:system-ui,-apple-system,Segoe UI,sans-serif",
  ].join(";");

  const panel = document.createElement("div");
  panel.style.cssText = "max-width:720px;margin:0 auto;display:grid;gap:16px";

  const titel = document.createElement("h2");
  titel.textContent = "Klangprüfung";
  titel.style.cssText = "margin:0;color:#c9a227;font-size:24px;letter-spacing:0.04em";

  const hinweis = document.createElement("p");
  hinweis.textContent = "Zwölf Klänge einzeln";
  hinweis.style.cssText = "margin:0;color:#f2efe9;opacity:0.8";

  const status = document.createElement("p");
  status.setAttribute("aria-live", "polite");
  status.textContent = "Bereit";
  status.style.cssText = "margin:0;min-height:1.4em;color:#c9a227";

  const raster = document.createElement("div");
  raster.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px";

  const knopf = (text: string, tun: () => void, rand = "#c9a227") => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.style.cssText = [
      "min-height:48px",
      "padding:10px 12px",
      "border:1px solid " + rand,
      "border-radius:8px",
      "background:#151a1f",
      "color:#f2efe9",
      "font:inherit",
      "font-size:16px",
      "cursor:pointer",
    ].join(";");
    button.addEventListener("click", tun);
    return button;
  };

  for (const art of KLANG_ARTEN) {
    raster.appendChild(
      knopf(KLANG_LABEL[art], () => {
        klangStarten(false);
        spieleKlang(art);
        status.textContent = KLANG_LABEL[art];
      }),
    );
  }

  const zugfolge = knopf(
    "Zugfolge",
    () => {
      for (const timer of testTimers) window.clearTimeout(timer);
      testTimers = [];
      const seq = baueZugSequenz({ playerId: "test", die: 3, from: 0, path: [1, 2, 3] });
      if (!seq) return;
      const plan = klangPlan({
        seq,
        feld: { kind: "shop", coinDelta: 3, keyDelta: 1, handkarte: true },
      });
      klangStarten(false);
      status.textContent = "Zugfolge läuft";
      for (const ereignis of plan) {
        testTimers.push(
          window.setTimeout(() => spieleKlang(ereignis.art, ereignis.stufe), 80 + ereignis.bei),
        );
      }
    },
    "#f2efe9",
  );
  zugfolge.style.gridColumn = "1 / -1";

  const schliessen = knopf("Schließen", testSchliessen, "#f2efe9");
  schliessen.style.gridColumn = "1 / -1";

  panel.append(titel, hinweis, status, raster, zugfolge, schliessen);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);
  testOverlay = overlay;

  testEsc = (event: KeyboardEvent) => {
    if (event.key === "Escape") testSchliessen();
  };
  window.addEventListener("keydown", testEsc);
}

/**
 * Rissgeräusch für die Rezept-Kisten: läuft mit dem Finger.
 *
 * Lautstärke und Tonhöhe steigen mit dem Fortschritt. Loslassen vor der
 * Schwelle blendet ab; der Schnapp ist ein eigener kurzer Ton.
 */
export interface RissKlang {
  setzen: (progress: number) => void;
  schnapp: () => void;
  stoppen: () => void;
}

export function rissStarten(): RissKlang | null {
  const context = audio();
  if (!context || !rauschen || !master) return null;
  if (context.state === "suspended") void context.resume();

  let quelle: AudioBufferSourceNode | null = context.createBufferSource();
  quelle.buffer = rauschen;
  quelle.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.8;
  const gain = context.createGain();
  const start = context.currentTime;
  gain.gain.setValueAtTime(0.0001, start);
  filter.frequency.setValueAtTime(320, start);
  quelle.connect(filter).connect(gain).connect(master);
  quelle.start(start);

  let zu = false;
  return {
    setzen(progress: number) {
      if (zu) return;
      const p = Math.max(0, Math.min(1, progress));
      const jetzt = context.currentTime;
      // Lautstärke und Tonhöhe folgen dem Finger.
      gain.gain.setTargetAtTime(0.0025 + p * 0.055, jetzt, 0.03);
      filter.frequency.setTargetAtTime(320 + p * 2200, jetzt, 0.03);
    },
    schnapp() {
      if (zu) return;
      const jetzt = context.currentTime;
      ton(context, "square", 1240, jetzt, 0.05, 0.05, 640);
      rauschKlang(context, jetzt, 0.07, 0.05, 2600, 900);
      gain.gain.setTargetAtTime(0.0001, jetzt + 0.05, 0.02);
    },
    stoppen() {
      if (zu) return;
      zu = true;
      const jetzt = context.currentTime;
      gain.gain.cancelScheduledValues(jetzt);
      gain.gain.setTargetAtTime(0.0001, jetzt, 0.04);
      try {
        quelle?.stop(jetzt + 0.2);
      } catch {
        // Schon gestoppt.
      }
      window.setTimeout(() => {
        try {
          quelle?.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Knoten schon weg.
        }
        quelle = null;
      }, 400);
    },
  };
}

/** Für die Beweisführung: Zählung je Art, ohne DOM. */
export function klangZaehler(): Record<string, number> {
  const zaehler: Record<string, number> = {};
  for (const eintrag of klangSpuren) zaehler[eintrag.art] = (zaehler[eintrag.art] ?? 0) + 1;
  return zaehler;
}

merken();

/**
 * Aufdeck-Band: leises Tick, wenn eine Karte an der Mittellinie vorbeizieht.
 * Sehr kurz und leise, damit sieben Karten nicht hämmern.
 */
export function bandTick(stufe = 0): void {
  const context = audio();
  if (!context || context.state !== "running") return;
  const now = context.currentTime + 0.005;
  const frequenz = 180 + (Math.abs(Math.round(stufe)) % 4) * 18;
  ton(context, "triangle", frequenz, now, 0.05, 0.02, frequenz * 0.8);
  spur("schritt");
}

/**
 * Aufdeck-Band: tiefer Ton beim Einrasten. Höhere Tiere bekommen einen
 * leisen hellen Oberton, damit ein Prisma-Treffer größer wirkt.
 */
export function bandSnap(tierIndex = 0): void {
  const context = audio();
  if (!context || context.state !== "running") return;
  const now = context.currentTime + 0.005;
  const stufe = Math.max(0, Math.min(3, Math.round(tierIndex)));
  ton(context, "sine", 120 - stufe * 6, now, 0.16, 0.08, 62);
  ton(context, "triangle", 84, now + 0.01, 0.18, 0.05, 48);
  klicken(context, now, 900 + stufe * 120, 0.03, 0.03);
  if (stufe >= 2) {
    ton(context, "sine", 720 + stufe * 120, now + 0.02, 0.12, 0.025);
  }
  spur("schleuse");
}

/**
 * Aufdeck-Band: heller Glanz je höher das Tier. Warme Sinus-Glocke, kein
 * Neon und kein schrilles Pfeifen.
 */
export function bandGlanz(tierIndex = 0): void {
  const context = audio();
  if (!context || context.state !== "running") return;
  const now = context.currentTime + 0.005;
  const stufe = Math.max(0, Math.min(3, Math.round(tierIndex)));
  const frequenz = 660 * Math.pow(2, stufe / 12);
  ton(context, "sine", frequenz, now, 0.2, 0.04);
  ton(context, "sine", frequenz * 1.5, now + 0.04, 0.16, 0.025);
  ton(context, "triangle", frequenz * 2, now + 0.08, 0.12, 0.015);
  spur("taler");
}
