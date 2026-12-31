/**
 * KOPFGELD-Ansagen für den TV: nur aus echten Ereignissen der Engine.
 * Gesetzt = neuer Träger (Ereignis KOPFGELD mit zielId), erledigt = Auszahlung.
 * Wachstum und Ruhen sind keine Ansage.
 */
import type { Ereignis } from "./types";

export interface KopfgeldAnsage {
  art: "GESETZT" | "ERLEDIGT";
  /** Wer handelt bzw. trägt (bei GESETZT der neue Träger). */
  wer: string;
  /** Auf wen sich das Kopfgeld bezieht. */
  aufWen: string;
  wert: number;
  bei: number;
  folge: number;
}

function nameVon(spieler: readonly { id: string; name: string }[], id: string | undefined): string {
  if (!id) return "Unbekannt";
  return spieler.find((s) => s.id === id)?.name ?? "Unbekannt";
}

/** Alle Ansagen aus der Ereignisliste, in Reihenfolge des Geschehens. */
export function kopfgeldAnsagen(
  ereignisse: readonly Ereignis[],
  spieler: readonly { id: string; name: string }[],
): KopfgeldAnsage[] {
  const ansagen: KopfgeldAnsage[] = [];
  for (const e of ereignisse) {
    if (typeof e.wert !== "number" || e.wert <= 0) continue;
    if (e.art === "KOPFGELD" && e.zielId) {
      ansagen.push({
        art: "GESETZT",
        wer: nameVon(spieler, e.spielerId),
        aufWen: nameVon(spieler, e.zielId),
        wert: e.wert,
        bei: e.bei,
        folge: e.folge,
      });
    } else if (e.art === "KOPFGELD_AUSZAHLUNG" && e.spielerId && e.zielId) {
      ansagen.push({
        art: "ERLEDIGT",
        wer: nameVon(spieler, e.spielerId),
        aufWen: nameVon(spieler, e.zielId),
        wert: e.wert,
        bei: e.bei,
        folge: e.folge,
      });
    }
  }
  return ansagen.sort((a, b) => a.folge - b.folge);
}

/** Neue Ansage nach einer bekannten Folge, oder null. */
export function naechsteKopfgeldAnsage(
  ereignisse: readonly Ereignis[],
  spieler: readonly { id: string; name: string }[],
  nachFolge: number,
): KopfgeldAnsage | null {
  return kopfgeldAnsagen(ereignisse, spieler).filter((a) => a.folge > nachFolge).pop() ?? null;
}
