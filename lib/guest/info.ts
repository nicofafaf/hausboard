/** Haus-Info für Gäste: fünf kurze Stichpunkte, vom Admin gepflegt. */

export const GUEST_INFO_KEY = "guestInfo";

export interface GuestInfo {
  wifi: string;
  bath: string;
  meals: string;
  shoes: string;
  tv: string;
}

export const GUEST_INFO_FIELDS: { key: keyof GuestInfo; label: string }[] = [
  { key: "wifi", label: "WLAN" },
  { key: "bath", label: "Bad" },
  { key: "meals", label: "Essenszeiten" },
  { key: "shoes", label: "Hausschuhe" },
  { key: "tv", label: "TV" },
];

export const DEFAULT_GUEST_INFO: GuestInfo = {
  wifi: "",
  bath: "",
  meals: "",
  shoes: "",
  tv: "",
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, 200) : "";
}

/** Gespeichertes JSON lesen; kaputte Werte werden zu leeren Stichpunkten. */
export function parseGuestInfo(raw: string | null | undefined): GuestInfo {
  if (!raw) return { ...DEFAULT_GUEST_INFO };
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      wifi: clean(data.wifi),
      bath: clean(data.bath),
      meals: clean(data.meals),
      shoes: clean(data.shoes),
      tv: clean(data.tv),
    };
  } catch {
    return { ...DEFAULT_GUEST_INFO };
  }
}

export function serializeGuestInfo(info: GuestInfo): string {
  return JSON.stringify({
    wifi: clean(info.wifi),
    bath: clean(info.bath),
    meals: clean(info.meals),
    shoes: clean(info.shoes),
    tv: clean(info.tv),
  });
}

/** Nur die Stichpunkte mit Inhalt – keine leeren Zeilen. */
export function guestInfoLines(info: GuestInfo): { label: string; value: string }[] {
  return GUEST_INFO_FIELDS.filter((field) => info[field.key].length > 0).map((field) => ({
    label: field.label,
    value: info[field.key],
  }));
}
