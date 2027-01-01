/**
 * W4 P1: Ruhige Begrüßung mit der eigenen Figur, einmal pro Gerät und Tag.
 * Reine Regeln ohne Datenbank: Tageszeit aus der Uhrzeit, Grußtext, Schlüssel
 * und Fälligkeit. Die Anzeige selbst liegt in components/begruessung.
 */
export type Tageszeit = "morgen" | "tag" | "abend" | "nacht";

export type BegruessungGeraet = "handy" | "rechner" | "tv";

/** Morgen 5–10, Tag 10–17, Abend 17–22, sonst Nacht. */
export function tageszeitAusStunde(stunde: number): Tageszeit {
  if (!Number.isFinite(stunde)) return "tag";
  const h = ((Math.trunc(stunde) % 24) + 24) % 24;
  if (h >= 5 && h < 10) return "morgen";
  if (h >= 10 && h < 17) return "tag";
  if (h >= 17 && h < 22) return "abend";
  return "nacht";
}

/** Aktuelle Stunde in Europe/Berlin; ohne Zeitzone die lokale Stunde. */
export function stundeInBerlin(now: Date = new Date()): number {
  try {
    return Number(
      new Intl.DateTimeFormat("de-DE", {
        hour: "2-digit",
        hourCycle: "h23",
        timeZone: "Europe/Berlin",
      }).format(now),
    );
  } catch {
    return now.getHours();
  }
}

export function grussWort(zeit: Tageszeit): string {
  switch (zeit) {
    case "morgen":
      return "Guten Morgen";
    case "tag":
      return "Hallo";
    case "abend":
      return "Guten Abend";
    default:
      return "Gute Nacht";
  }
}

/** Kurzer Gruß; mit Name „Guten Abend, Selina.“, ohne „Guten Abend.“ */
export function grussText(zeit: Tageszeit, name?: string | null): string {
  const sauber = (name ?? "").trim();
  return sauber ? `${grussWort(zeit)}, ${sauber}.` : `${grussWort(zeit)}.`;
}

export const BEGRUESSUNG_PREFIX = "hausboard.begruessung";

/** Ein Schlüssel je Gerät und Person; Gäste ohne Kennung teilen sich „gast“. */
export function begruessungSchluessel(geraet: BegruessungGeraet, personId?: string | null): string {
  const id = (personId ?? "").trim() || "gast";
  return `${BEGRUESSUNG_PREFIX}.${geraet}.${id}`;
}

/** Einmal pro Tag: alles außer dem heutigen TagKey ist fällig. */
export function begruessungFaellig(gespeichert: string | null | undefined, tagKey: string): boolean {
  return gespeichert !== tagKey;
}

/** Ruhige Pose je Tageszeit: morgens und tags ein Winken, sonst Stehen. */
export function poseFuerZeit(zeit: Tageszeit): "winken" | "stehen" {
  return zeit === "morgen" || zeit === "tag" ? "winken" : "stehen";
}
