/**
 * NULLSTUNDE – Balancing-Modell (Monte-Carlo). Kein Spielcode, nur eine
 * ehrliche Rechnung für die Gewinnquoten bei 3, 4, 6 und 8 Spielern.
 *
 * Modell je Partie:
 * - Zylinder, Sicherungen, Dauer und Saboteure wie in den Regeln.
 * - Ein Zugriff dauert 3 bis 8 s (Übernahme + Eingabe); mit 8 % Wahrscheinlichkeit
 *   verstreicht ein Zugriff ungenutzt (10-s-Timeout).
 * - Loyalisten treffen die richtige Ziffer mit pL, sonst eine zufällige der 10.
 * - Saboteure geben mit pS absichtlich eine falsche Ziffer ein, sonst richtig.
 * - Nach je zwei falschen Ziffern ruft ein zufälliger Spieler mit freiem
 *   Lockdown eine Abstimmung aus (6 s, Timer friert ein). Jeder Loyalist wählt
 *   mit `treffer` einen echten Saboteur, sonst einen Unschuldigen; Saboteure
 *   wählen einen Loyalisten. Mehrheit auf Saboteur → Sieg; Mehrheit auf
 *   Unschuldigen → gesperrt (gibt nicht mehr ein); sonst nichts.
 * - Richtige Ziffer: +15 s. Zeitablauf oder letzte Sicherung weg → Saboteur-Sieg.
 */
import type { NullstundeSchwierigkeit } from "./types";
import { NULLSTUNDE_REGELN, saboteurAnzahl } from "./types";

export interface BalanceParameter {
  pL: number;
  pS: number;
  treffer: number;
  timeoutAnteil: number;
}

export const BALANCE_PARAMETER: Record<NullstundeSchwierigkeit, BalanceParameter> = {
  STANDARD: { pL: 0.86, pS: 0.55, treffer: 0.4, timeoutAnteil: 0.08 },
  ESKALATION: { pL: 0.8, pS: 0.6, treffer: 0.4, timeoutAnteil: 0.08 },
};

/** Trefferwahrscheinlichkeit im Lockdown je Spielerzahl (Gruppenwissen). */
export const BALANCE_TREFFER: Record<number, number> = { 3: 0.35, 4: 0.38, 6: 0.5, 8: 0.48 };

export interface BalanceErgebnis {
  spieler: number;
  saboteure: number;
  schwierigkeit: NullstundeSchwierigkeit;
  partien: number;
  loyalistenSiege: number;
  quote: number;
}

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulierePartie(
  spielerzahl: number,
  schwierigkeit: NullstundeSchwierigkeit,
  rng: () => number,
): { loyalistenSieg: boolean; dauerS: number } {
  const regeln = NULLSTUNDE_REGELN[schwierigkeit];
  const param = BALANCE_PARAMETER[schwierigkeit];
  const treffer = BALANCE_TREFFER[spielerzahl] ?? 0.4;
  const k = saboteurAnzahl(spielerzahl);
  const spieler = Array.from({ length: spielerzahl }, (_, i) => ({
    id: i,
    saboteur: i < k,
    gesperrt: false,
    lockdownFrei: true,
  }));
  let sicherungen = regeln.sicherungen;
  let offen = 0;
  let zeit = 0;
  let fehlversucheSeitLockdown = 0;
  let ergebnis: boolean | null = null;

  const mehrheit = (stimmen: Map<number, number>): number | null => {
    const noetig = Math.floor(spielerzahl / 2) + 1;
    for (const [ziel, anzahl] of stimmen) if (anzahl >= noetig) return ziel;
    return null;
  };

  const lockdown = () => {
    const moegliche = spieler.filter((s) => s.lockdownFrei);
    if (moegliche.length === 0) return;
    const ausloeser = moegliche[Math.floor(rng() * moegliche.length)];
    ausloeser.lockdownFrei = false;
    const stimmen = new Map<number, number>();
    for (const waehler of spieler) {
      let ziel: number;
      if (waehler.saboteur) {
        const loyalisten = spieler.filter((s) => !s.saboteur && s.id !== waehler.id);
        ziel = loyalisten[Math.floor(rng() * loyalisten.length)].id;
      } else if (waehler.id !== ausloeser.id || rng() < 0.5) {
        // Loyalisten wählen mit `treffer` einen Saboteur, sonst einen Unschuldigen.
        if (rng() < treffer) {
          const saboteure = spieler.filter((s) => s.saboteur && s.id !== waehler.id);
          ziel = saboteure[Math.floor(rng() * saboteure.length)].id;
        } else {
          const unschuldige = spieler.filter((s) => !s.saboteur && s.id !== waehler.id);
          ziel = (unschuldige.length > 0 ? unschuldige : spieler.filter((s) => s.id !== waehler.id))[
            Math.floor(rng() * Math.max(1, unschuldige.length > 0 ? unschuldige.length : spielerzahl - 1))
          ].id;
        }
      } else {
        ziel = ausloeser.id;
      }
      stimmen.set(ziel, (stimmen.get(ziel) ?? 0) + 1);
    }
    const zielId = mehrheit(stimmen);
    if (zielId === null) return;
    const ziel = spieler.find((s) => s.id === zielId)!;
    if (ziel.saboteur) {
      ergebnis = true;
    } else {
      ziel.gesperrt = true;
    }
  };

  while (ergebnis === null) {
    // Zugriff: Übernahme (1–3 s) + Eingabe (2–5 s), manchmal Timeout (10 s).
    const zugriffDauer = rng() < param.timeoutAnteil ? 10 : 3 + rng() * 5;
    if (zeit + zugriffDauer > regeln.dauerMs / 1000) {
      zeit = regeln.dauerMs / 1000;
      ergebnis = false;
      break;
    }
    zeit += zugriffDauer;
    if (rng() < param.timeoutAnteil) continue;

    const berechtigt = spieler.filter((s) => !s.gesperrt);
    const wer = berechtigt[Math.floor(rng() * berechtigt.length)];
    const richtig = wer.saboteur ? rng() >= param.pS : rng() < param.pL;
    if (richtig) {
      offen += 1;
      fehlversucheSeitLockdown = 0;
      if (zeit + 15 > regeln.dauerMs / 1000) {
        // +15 s über die Frist hinaus: die Frist wächst mit, Zeit läuft weiter.
      }
      if (offen >= regeln.zylinder) {
        ergebnis = true;
        break;
      }
      zeit -= 15; // Bonus: die Frist wächst um 15 s
    } else {
      sicherungen -= 1;
      fehlversucheSeitLockdown += 1;
      if (sicherungen <= 0) {
        ergebnis = false;
        break;
      }
      if (fehlversucheSeitLockdown >= 2) {
        fehlversucheSeitLockdown = 0;
        lockdown();
        if (ergebnis !== null) break;
        zeit += 6; // Auslösen und Abstimmen (Timer friert ein, nur die Bedenkzeit zählt)
      }
    }
    if (zeit >= regeln.dauerMs / 1000 + 1e-9) {
      ergebnis = false;
      break;
    }
  }
  return { loyalistenSieg: ergebnis === true, dauerS: Math.max(1, Math.round(zeit * 10) / 10) };
}

export function balanceTabelle(partien = 3000): BalanceErgebnis[] {
  const rng = rngAus(20261228);
  const ergebnisse: BalanceErgebnis[] = [];
  let seed = 0;
  for (const schwierigkeit of ["STANDARD", "ESKALATION"] as const) {
    for (const spieler of [3, 4, 6, 8]) {
      seed += 1;
      const r = rngAus(1000 + seed);
      let siege = 0;
      for (let i = 0; i < partien; i += 1) {
        if (simulierePartie(spieler, schwierigkeit, r).loyalistenSieg) siege += 1;
      }
      ergebnisse.push({
        spieler,
        saboteure: saboteurAnzahl(spieler),
        schwierigkeit,
        partien,
        loyalistenSiege: siege,
        quote: Math.round((siege / partien) * 1000) / 1000,
      });
    }
  }
  void rng;
  return ergebnisse;
}
