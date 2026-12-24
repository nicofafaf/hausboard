"use client";

/**
 * FamilieParty-Klänge laufen seit Runde 47 über den gemeinsamen
 * HausBoard-Klang-Satz (`lib/audio/toene.ts`). Dieses Modul hält nur noch die
 * alten Namen und die Beweisliste für die Dev-Route; eigene Oszillatoren gibt
 * es hier nicht mehr. Schalter „Töne“, 120-ms-Sperre und Reduced-Motion-Freiheit
 * kommen aus lib/audio.
 */
import { KLANG_ARTEN, KLANG_LABEL, type KlangArt } from "@/lib/familieparty/klang";
import { armHausAudio, istAudioBereit, spieleHausTon, type HausTon } from "@/lib/audio/toene";

const KLANG_AUF_TON: Record<KlangArt, HausTon> = {
  wurf: "rundeStart",
  schritt: "ticken",
  taler: "punkte",
  schluessel: "kiste",
  karte: "aufdecken",
  aussetzen: "spielerwechsel",
  zoll: "ticken",
  duell: "fehler",
  schleuse: "aufdecken",
  shop: "punkte",
  gabelung: "ticken",
  handkarte: "aufdecken",
};

export const klangSpuren: { art: KlangArt; at: number }[] = [];
const MAX_SPUREN = 400;
let gestartet = false;

export function klangBereit(): boolean {
  return gestartet && istAudioBereit();
}

export function klangPegel(): number {
  return 0;
}

export function klangStarten(_mitTeppich = false): void {
  gestartet = true;
  armHausAudio();
  merke();
}

export function klangStoppen(): void {
  gestartet = false;
  merke();
}

export function teppichHoehe(_hoch: boolean): void {
  // Kein Dauerteppich mehr: der Klang-Satz ist bewusst kurz und ruhig.
}

function merke(): void {
  if (typeof window === "undefined") return;
  const ziel = window as unknown as {
    __fpKlang?: { art: KlangArt; at: number }[];
    __fpKlangState?: () => { state: string; rms: number };
  };
  ziel.__fpKlang = klangSpuren;
  ziel.__fpKlangState = () => ({ state: gestartet ? "running" : "closed", rms: 0 });
}

function spur(art: KlangArt): void {
  klangSpuren.push({ art, at: Math.round(performance.now()) });
  if (klangSpuren.length > MAX_SPUREN) klangSpuren.splice(0, klangSpuren.length - MAX_SPUREN);
  merke();
}

/** Ein Klang je Ereignis; alles läuft über den zentralen Klang-Satz. */
export function spieleKlang(art: KlangArt, _stufe = 0): void {
  const ziel = KLANG_AUF_TON[art];
  if (!ziel) return;
  gestartet = true;
  armHausAudio();
  spieleHausTon(ziel);
  spur(art);
}

export function klangZaehler(): Record<string, number> {
  const zaehler: Record<string, number> = {};
  for (const eintrag of klangSpuren) zaehler[eintrag.art] = (zaehler[eintrag.art] ?? 0) + 1;
  return zaehler;
}

/** Prüfmodus `?klangtest=1`: schlichte Liste aller Klänge, ohne eigene Töne. */
export function klangTestStarten(): void {
  if (typeof document === "undefined" || document.querySelector("[data-hb-klangtest]")) return;
  const box = document.createElement("div");
  box.setAttribute("data-hb-klangtest", "true");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Klangprüfung");
  box.style.cssText = "position:fixed;left:16px;bottom:16px;z-index:9999;display:flex;flex-wrap:wrap;gap:8px;max-width:720px;padding:12px;border:1px solid #c9a227;border-radius:12px;background:#0b0d10;color:#f2efe9";
  for (const art of KLANG_ARTEN) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.textContent = KLANG_LABEL[art];
    knopf.style.cssText = "min-height:44px;padding:6px 10px;border:1px solid #c9a227;border-radius:8px;background:#0b0d10;color:#f2efe9;font:inherit";
    knopf.addEventListener("click", () => spieleKlang(art));
    box.appendChild(knopf);
  }
  document.body.appendChild(box);
}

export interface RissKlang {
  setzen: (progress: number) => void;
  schnapp: () => void;
  stoppen: () => void;
}

/** Rezept-Kisten: nur der kurze Schnapp-Ton, kein Dauerrauschen. */
export function rissStarten(): RissKlang | null {
  armHausAudio();
  let fertig = false;
  return {
    setzen() {},
    schnapp() {
      if (fertig) return;
      fertig = true;
      spieleHausTon("aufdecken");
    },
    stoppen() {
      fertig = true;
    },
  };
}

export function bandTick(_stufe = 0): void {
  spieleHausTon("ticken", { volume: 0.6 });
}

export function bandSnap(_tierIndex = 0): void {
  spieleHausTon("aufdecken");
}

export function bandGlanz(_tierIndex = 0): void {
  spieleHausTon("punkte");
}

merke();
