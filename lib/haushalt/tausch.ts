/**
 * W5 P7: Tausch zu zweit. Eine Person fragt, die andere Person einer Aufgabe
 * an; erst wenn beide bestätigt haben, wandert die Zuständigkeit. Die Punkte
 * hängen an der Aufgabe und gehen mit der Zuständigkeit an die neue Person
 * (die Erledigung bucht immer auf die zuständige Person).
 *
 * Reine Regeln ohne Datenbank, damit der Ablauf testbar bleibt.
 */

export type TauschGrund = "fremd" | "schon_bestaetigt" | "beendet";

export type TauschStand = {
  fromPersonId: string;
  toPersonId: string;
  fromConfirmedAt: Date | string | null;
  toConfirmedAt: Date | string | null;
  status: string;
};

export type TauschStatus = "offen" | "wartetAufGeber" | "wartetAufNehmer" | "abgeschlossen" | "abgelehnt";

function hatZeit(wert: Date | string | null | undefined): boolean {
  return wert !== null && wert !== undefined && String(wert).length > 0;
}

/** Kurzer Stand der Anfrage für Anzeige und Prüfung. */
export function tauschStatus(anfrage: TauschStand): TauschStatus {
  if (anfrage.status === "DECLINED") return "abgelehnt";
  if (anfrage.status === "ACCEPTED") return "abgeschlossen";
  const von = hatZeit(anfrage.fromConfirmedAt);
  const an = hatZeit(anfrage.toConfirmedAt);
  if (von && an) return "abgeschlossen";
  if (an) return "wartetAufGeber";
  if (von) return "wartetAufNehmer";
  return "offen";
}

export function tauschStatusText(status: TauschStatus, offenName?: string | null): string {
  switch (status) {
    case "offen":
      return "Beide bestätigen noch";
    case "wartetAufGeber":
      return offenName ? `Wartet auf ${offenName}` : "Wartet auf Bestätigung";
    case "wartetAufNehmer":
      return offenName ? `Wartet auf ${offenName}` : "Wartet auf Bestätigung";
    case "abgeschlossen":
      return "Getauscht";
    default:
      return "Abgelehnt";
  }
}

export type TauschAntwort =
  | { ok: true; naechster: TauschStand; abgeschlossen: boolean }
  | { ok: false; grund: TauschGrund };

/**
 * Eine Bestätigung verbuchen. Jede der beiden Personen bestätigt genau
 * einmal; eine doppelte Bestätigung derselben Person zählt nicht.
 */
export function tauschBestaetigen(
  anfrage: TauschStand,
  personId: string,
  now: Date = new Date(),
): TauschAntwort {
  if (anfrage.status !== "PENDING" && anfrage.status !== "ACCEPTED") {
    return { ok: false, grund: "beendet" };
  }
  if (anfrage.status === "ACCEPTED" || (hatZeit(anfrage.fromConfirmedAt) && hatZeit(anfrage.toConfirmedAt))) {
    return { ok: false, grund: "beendet" };
  }
  if (personId !== anfrage.fromPersonId && personId !== anfrage.toPersonId) {
    return { ok: false, grund: "fremd" };
  }
  if (personId === anfrage.fromPersonId) {
    if (hatZeit(anfrage.fromConfirmedAt)) return { ok: false, grund: "schon_bestaetigt" };
    const naechster: TauschStand = { ...anfrage, fromConfirmedAt: now };
    return { ok: true, naechster, abgeschlossen: hatZeit(naechster.toConfirmedAt) };
  }
  if (hatZeit(anfrage.toConfirmedAt)) return { ok: false, grund: "schon_bestaetigt" };
  const naechster: TauschStand = { ...anfrage, toConfirmedAt: now };
  return { ok: true, naechster, abgeschlossen: hatZeit(naechster.fromConfirmedAt) };
}

/** Ablehnen darf jede der beiden Personen, solange nicht getauscht ist. */
export function tauschAblehnen(anfrage: TauschStand, personId: string): { ok: boolean; grund?: TauschGrund } {
  if (anfrage.status === "ACCEPTED" || anfrage.status === "DECLINED") return { ok: false, grund: "beendet" };
  if (personId !== anfrage.fromPersonId && personId !== anfrage.toPersonId) return { ok: false, grund: "fremd" };
  return { ok: true };
}

/** Nach dem Tausch gehört die Aufgabe der anfragenden Zielperson. */
export function neuerZustaendiger(anfrage: Pick<TauschStand, "toPersonId">): string {
  return anfrage.toPersonId;
}

/** Die Punkte der Aufgabe bleiben Aufgabenpunkte und wandern mit der Person. */
export function punkteMitZustaendigkeit(aufgabenPunkte: number, neuePersonId: string): { punkte: number; personId: string } {
  return { punkte: Math.max(0, Math.round(aufgabenPunkte)), personId: neuePersonId };
}

/** Ruhiger Chronik-Eintrag zum abgeschlossenen Tausch. */
export function tauschChronikText(titel: string, vonName: string, anName: string): string {
  return `Tausch: „${titel}“ von ${vonName} an ${anName}.`;
}
