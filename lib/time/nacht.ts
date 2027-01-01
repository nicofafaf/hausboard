/**
 * W6 P10: Abends dunkler. Ab 21:00 Europe/Berlin schaltet die App (und der TV)
 * ruhig in den Nachtstand: etwas dunkler und kontrastärmer, aber Text bleibt
 * klar lesbar. Ab 7:00 gilt wieder der Tag.
 */

export const NACHT_AB_STUNDE = 21;
export const NACHT_BIS_STUNDE = 7;

/** Faktoren für den Nachtstand; klein und ruhig, Text bleibt über 4,5:1. */
export const NACHT_BRIGHTNESS = 0.84;
export const NACHT_SATURATION = 0.88;

export type NachtStufe = "nacht" | "tag";

/** Stunde (0–23) in Europe/Berlin; fällt ohne Intl auf die lokale Stunde zurück. */
export function stundeInBerlin(now: Date, timeZone: string = "Europe/Berlin"): number {
  try {
    const parts = new Intl.DateTimeFormat("de-DE", {
      timeZone,
      hour: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? NaN);
    if (Number.isFinite(hour)) return ((Math.trunc(hour) % 24) + 24) % 24;
  } catch {
    // Ohne Zeitzonentabelle gilt die lokale Uhr.
  }
  return now.getHours();
}

/** Gilt Nacht? 21:00 bis 06:59. */
export function istNacht(now: Date, timeZone: string = "Europe/Berlin"): boolean {
  const hour = stundeInBerlin(now, timeZone);
  return hour >= NACHT_AB_STUNDE || hour < NACHT_BIS_STUNDE;
}

export function nachtStufe(now: Date, timeZone: string = "Europe/Berlin"): NachtStufe {
  return istNacht(now, timeZone) ? "nacht" : "tag";
}

/** Dimm-Faktor für eine Stufe; Tag = 1. */
export function nachtFaktor(stufe: NachtStufe): number {
  return stufe === "nacht" ? NACHT_BRIGHTNESS : 1;
}

/** Attributwert für html[data-nacht]: "1" oder "0". */
export function nachtAttribut(now: Date, timeZone: string = "Europe/Berlin"): "1" | "0" {
  return istNacht(now, timeZone) ? "1" : "0";
}
