/**
 * W6 P1: Fernbedienungs-Menü für die W5-Seiten. Vier ruhige Kacheln in der
 * TV-Übersicht und auf der Handy-Fernbedienung: Timer, Koch-Rad, Einkauf,
 * Wochenziele. Reine Daten und kurze Zustandstexte, damit TV und Handy
 * dieselben Worte zeigen.
 */
import type { StartCardId } from "@/lib/tv/startCards";

export type RemoteMenuId = "timer" | "kochrad" | "einkauf" | "ziele";

export interface RemoteMenuZiel {
  id: RemoteMenuId;
  label: string;
  href: string;
  /** Startkarte, auf der die Fernbedienung bleibt. */
  card: StartCardId;
  /** Kurzer Zustandstext für die TV-Kachel. */
  text: string;
}

export const REMOTE_MENU_IDS: readonly RemoteMenuId[] = ["timer", "kochrad", "einkauf", "ziele"];

/** Ruhige, ganze Zahl ab null; kaputte Werte werden zu null. */
function zahl(wert: number): number {
  return Number.isFinite(wert) ? Math.max(0, Math.trunc(wert)) : 0;
}

/** Timer: immer bereit, das Gerät steht still, bis jemand startet. */
export function timerText(): string {
  return "Bereit";
}

/** Koch-Rad: Anzahl der Gerichte aus dem Wochenpack. */
export function kochradText(gerichte: number): string {
  const n = zahl(gerichte);
  if (n === 0) return "Kein Gericht";
  return n === 1 ? "1 Gericht" : `${n} Gerichte`;
}

/** Einkauf: offene Einträge. */
export function einkaufText(offen: number): string {
  const n = zahl(offen);
  if (n === 0) return "Alles erledigt";
  return n === 1 ? "1 offen" : `${n} offen`;
}

/** Wochenziele: Personen mit Ziel in dieser Woche. */
export function zieleText(ziele: number): string {
  const n = zahl(ziele);
  if (n === 0) return "Kein Ziel";
  return n === 1 ? "1 Ziel" : `${n} Ziele`;
}

export function baueRemoteMenu(status: {
  kochradGerichte: number;
  einkaufOffen: number;
  wochenziele: number;
}): RemoteMenuZiel[] {
  return [
    { id: "timer", label: "Timer", href: "/tv/timer", card: "heute", text: timerText() },
    {
      id: "kochrad",
      label: "Koch-Rad",
      href: "/tv/essen/rad",
      card: "kueche",
      text: kochradText(status.kochradGerichte),
    },
    {
      id: "einkauf",
      label: "Einkauf",
      href: "/tv/einkauf",
      card: "heute",
      text: einkaufText(status.einkaufOffen),
    },
    {
      id: "ziele",
      label: "Wochenziele",
      href: "/tv/ziele",
      card: "heute",
      text: zieleText(status.wochenziele),
    },
  ];
}
