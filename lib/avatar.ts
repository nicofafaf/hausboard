/**
 * Charakter-Baukasten, Phase 1: eine Figur ist ein kompakter Seed aus Zahlen,
 * nie ein Bild. Derselbe Seed ergibt immer dieselbe Figur – Porträt wie
 * Ganzkörperform zeichnen ausschließlich aus diesen Werten.
 *
 * Format: `a` (Format-Version) + je ein Base36-Zeichen pro Feld, in der
 * Reihenfolge von AVATAR_FIELDS. Ein unbekannter oder kaputter Seed fällt
 * still auf die Standardfigur zurück, damit nie eine leere Fläche entsteht.
 */

export const AVATAR_VERSION = "a";

/** Base36 – die Werte bleiben unter 36, damit ein Zeichen je Feld reicht. */
const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

export interface AvatarOption {
  id: string;
  label: string;
  /** Baustein für die gesprochene Beschreibung („runde Augen“). */
  say: string;
  /** Nur bei Farben: der Ton, den die Zeichnung benutzt. */
  color?: string;
}

export interface AvatarField {
  id: AvatarFieldId;
  /** Kurz für den Fortschritt („Gesicht“). */
  label: string;
  /** Die Frage über den Kacheln. */
  question: string;
  options: readonly AvatarOption[];
}

export type AvatarFieldId =
  | "face"
  | "eyes"
  | "brows"
  | "mouth"
  | "hair"
  | "hairColor"
  | "skin"
  | "glasses"
  | "beard"
  | "shirt"
  | "pattern"
  | "height"
  | "hat"
  | "pants"
  | "shoes";

export const AVATAR_FIELDS: readonly AvatarField[] = [
  {
    id: "face",
    label: "Gesicht",
    question: "Welche Gesichtsform passt?",
    options: [
      { id: "rund", label: "Rund", say: "rundes Gesicht" },
      { id: "oval", label: "Oval", say: "ovales Gesicht" },
      { id: "eckig", label: "Eckig", say: "eckiges Gesicht" },
    ],
  },
  {
    id: "eyes",
    label: "Augen",
    question: "Welche Augen?",
    options: [
      { id: "rund", label: "Rund", say: "runde Augen" },
      { id: "schmal", label: "Schmal", say: "schmale Augen" },
      { id: "gross", label: "Groß", say: "große Augen" },
      { id: "zwinker", label: "Zwinkernd", say: "zwinkernde Augen" },
    ],
  },
  {
    id: "brows",
    label: "Brauen",
    question: "Welche Brauen?",
    options: [
      { id: "gerade", label: "Gerade", say: "gerade Brauen" },
      { id: "gewoelbt", label: "Gewölbt", say: "gewölbte Brauen" },
      { id: "buschig", label: "Buschig", say: "buschige Brauen" },
      { id: "hoch", label: "Hoch", say: "hoch gezogene Brauen" },
    ],
  },
  {
    id: "mouth",
    label: "Mund",
    question: "Welcher Mund?",
    options: [
      { id: "laecheln", label: "Lächeln", say: "ein Lächeln" },
      { id: "breit", label: "Breit", say: "ein breites Lachen" },
      { id: "klein", label: "Klein", say: "ein kleiner Mund" },
      { id: "grinsen", label: "Grinsen", say: "ein Grinsen" },
    ],
  },
  {
    id: "hair",
    label: "Haare",
    question: "Welche Frisur?",
    options: [
      { id: "kurz", label: "Kurz", say: "kurze" },
      { id: "bob", label: "Bob", say: "halblange" },
      { id: "lang", label: "Lang", say: "lange" },
      { id: "lockig", label: "Lockig", say: "lockige" },
      { id: "zopf", label: "Zopf", say: "ein Zopf" },
      { id: "glatze", label: "Glatze", say: "eine Glatze" },
    ],
  },
  {
    id: "hairColor",
    label: "Haarfarbe",
    question: "Welche Haarfarbe?",
    options: [
      { id: "schwarz", label: "Schwarz", say: "schwarze", color: "#9aa3ad" },
      { id: "braun", label: "Braun", say: "braune", color: "#9aa3ad" },
      { id: "blond", label: "Blond", say: "blonde", color: "#c9a227" },
      { id: "rot", label: "Rot", say: "rote", color: "#c9a227" },
      { id: "grau", label: "Grau", say: "graue", color: "#9aa3ad" },
      { id: "weiss", label: "Weiß", say: "weiße", color: "#f2efe9" },
    ],
  },
  {
    id: "skin",
    label: "Hautton",
    question: "Welcher Hautton?",
    options: [
      { id: "hell", label: "Hell", say: "helle Haut", color: "#f2efe9" },
      { id: "mittel", label: "Mittel", say: "mittlere Haut", color: "#f2efe9" },
      { id: "olive", label: "Olive", say: "olive Haut", color: "rgba(201, 162, 39, 0.75)" },
      { id: "braun", label: "Braun", say: "braune Haut", color: "rgba(242, 239, 233, 0.85)" },
      { id: "dunkel", label: "Dunkel", say: "dunkle Haut", color: "rgba(154, 163, 173, 0.9)" },
    ],
  },
  {
    id: "glasses",
    label: "Brille",
    question: "Brille oder nicht?",
    options: [
      { id: "keine", label: "Keine", say: "keine Brille" },
      { id: "rund", label: "Runde Brille", say: "eine runde Brille" },
      { id: "eckig", label: "Eckige Brille", say: "eine eckige Brille" },
      { id: "sonnenbrille", label: "Sonnenbrille", say: "eine Sonnenbrille" },
    ],
  },
  {
    id: "beard",
    label: "Bart",
    question: "Bart?",
    options: [
      { id: "keine", label: "Kein Bart", say: "kein Bart" },
      { id: "schnauzer", label: "Schnauzer", say: "ein Schnauzer" },
      { id: "bart", label: "Kinnbart", say: "ein Kinnbart" },
      { id: "vollbart", label: "Vollbart", say: "ein Vollbart" },
    ],
  },
  {
    id: "shirt",
    label: "Kleidung",
    question: "Welche Shirtfarbe?",
    options: [
      { id: "blau", label: "Blau", say: "blaues Shirt", color: "#c9a227" },
      { id: "rot", label: "Rot", say: "rotes Shirt", color: "#f2efe9" },
      { id: "gruen", label: "Grün", say: "grünes Shirt", color: "#9aa3ad" },
      { id: "gelb", label: "Gelb", say: "gelbes Shirt", color: "#c9a227" },
      { id: "lila", label: "Lila", say: "lila Shirt", color: "rgba(242, 239, 233, 0.8)" },
      { id: "grau", label: "Grau", say: "graues Shirt", color: "#9aa3ad" },
    ],
  },
  {
    id: "pattern",
    label: "Muster",
    question: "Muster auf dem Shirt?",
    options: [
      { id: "uni", label: "Einfarbig", say: "einfarbig", color: "solid" },
      { id: "streifen", label: "Streifen", say: "mit Streifen", color: "stripes" },
      { id: "punkte", label: "Punkte", say: "mit Punkten", color: "dots" },
      { id: "karo", label: "Karo", say: "mit Karo", color: "checks" },
    ],
  },
  {
    id: "height",
    label: "Größe",
    question: "Wie groß ist die Figur?",
    options: [
      { id: "klein", label: "Klein", say: "klein" },
      { id: "mittel", label: "Mittel", say: "mittelgroß" },
      { id: "gross", label: "Groß", say: "groß" },
    ],
  },
  {
    id: "hat",
    label: "Kopfbedeckung",
    question: "Noch eine Kopfbedeckung?",
    options: [
      { id: "keine", label: "Keine", say: "ohne Kappe", color: "none" },
      { id: "kappe", label: "Kappe", say: "mit Kappe", color: "#f2efe9" },
      { id: "muetze", label: "Mütze", say: "mit Mütze", color: "#c9a227" },
      { id: "zylinder", label: "Zylinder", say: "mit Zylinder", color: "#0b0d10" },
      { id: "stirnband", label: "Stirnband", say: "mit Stirnband", color: "#c9a227" },
    ],
  },
  {
    id: "pants",
    label: "Hose",
    question: "Welche Hosenfarbe?",
    options: [
      { id: "jeans", label: "Jeans", say: "eine blaue Jeans", color: "#9aa3ad" },
      { id: "schwarz", label: "Schwarz", say: "eine schwarze Hose", color: "#0b0d10" },
      { id: "grau", label: "Grau", say: "eine graue Hose", color: "#9aa3ad" },
      { id: "braun", label: "Braun", say: "eine braune Hose", color: "#9aa3ad" },
    ],
  },
  {
    id: "shoes",
    label: "Schuhe",
    question: "Welche Schuhe?",
    options: [
      { id: "sneaker", label: "Sneaker", say: "weiße Sneaker", color: "#f2efe9" },
      { id: "schwarz", label: "Schwarz", say: "schwarze Schuhe", color: "#0b0d10" },
      { id: "braun", label: "Braun", say: "braune Schuhe", color: "#9aa3ad" },
      { id: "gruen", label: "Grün", say: "grüne Schuhe", color: "#9aa3ad" },
    ],
  },
] as const;

export type Avatar = Record<AvatarFieldId, number>;

/** Standardfigur: freundlich, unauffällig, ohne Extras. */
export const DEFAULT_AVATAR: Avatar = {
  face: 0,
  eyes: 0,
  brows: 0,
  mouth: 0,
  hair: 0,
  hairColor: 1,
  skin: 1,
  glasses: 0,
  beard: 0,
  shirt: 0,
  pattern: 0,
  height: 1,
  hat: 0,
  pants: 0,
  shoes: 0,
};

function clampField(id: AvatarFieldId, value: number): number {
  const field = AVATAR_FIELDS.find((entry) => entry.id === id);
  if (!field) return 0;
  if (!Number.isFinite(value) || value < 0) return DEFAULT_AVATAR[id];
  return Math.min(Math.trunc(value), field.options.length - 1);
}

export function fieldById(id: AvatarFieldId): AvatarField {
  const field = AVATAR_FIELDS.find((entry) => entry.id === id);
  if (!field) throw new Error(`Unbekanntes Feld: ${id}`);
  return field;
}

export function optionFor(id: AvatarFieldId, avatar: Avatar): AvatarOption {
  const field = fieldById(id);
  return field.options[clampField(id, avatar[id])] ?? field.options[0];
}

/**
 * Jede Ziffer im Seed steht für ein Feld. Alte Seeds ohne Hose/Schuhe
 * (14 Zeichen) bleiben gültig und bekommen die Standardwerte.
 */
export function isAvatarSeed(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const legacyLength = 1 + 13;
  if (value.length !== AVATAR_FIELDS.length + 1 && value.length !== legacyLength) return false;
  if (!value.startsWith(AVATAR_VERSION)) return false;
  for (const char of value.slice(1)) {
    const index = DIGITS.indexOf(char);
    if (index < 0) return false;
  }
  return true;
}

export function encodeAvatar(avatar: Avatar): string {
  let out = AVATAR_VERSION;
  for (const field of AVATAR_FIELDS) {
    out += DIGITS[clampField(field.id, avatar[field.id])];
  }
  return out;
}

/**
 * Liest einen Seed. Unbekannte Zeichen, falsche Länge oder Werte außerhalb
 * der Auswahl führen nicht zu einem Fehler, sondern zur Standardfigur.
 */
export function parseAvatarSeed(seed: string | null | undefined): Avatar {
  if (!isAvatarSeed(seed)) return { ...DEFAULT_AVATAR };
  const avatar = { ...DEFAULT_AVATAR };
  AVATAR_FIELDS.forEach((field, index) => {
    const char = seed[index + 1];
    if (char === undefined) return;
    const raw = DIGITS.indexOf(char);
    const max = field.options.length - 1;
    avatar[field.id] = raw < 0 || raw > max ? DEFAULT_AVATAR[field.id] : raw;
  });
  return avatar;
}

export function serializeAvatar(avatar: Avatar): string {
  return encodeAvatar(avatar);
}

/** Zufall ohne Überraschungen: jede Auswahl wird gleich wahrscheinlich. */
export function randomAvatar(random: () => number = Math.random): Avatar {
  const avatar = { ...DEFAULT_AVATAR };
  for (const field of AVATAR_FIELDS) {
    const roll = Math.min(Math.max(random(), 0), 0.999999);
    avatar[field.id] = Math.floor(roll * field.options.length);
  }
  return avatar;
}

export interface AvatarColors {
  skin: string;
  hair: string;
  shirt: string;
  pants: string;
  shoes: string;
}

export function avatarColors(avatar: Avatar): AvatarColors {
  return {
    skin: optionFor("skin", avatar).color ?? "#f2efe9",
    hair:
      optionFor("hair", avatar).id === "glatze"
        ? (optionFor("skin", avatar).color ?? "#f2efe9")
        : (optionFor("hairColor", avatar).color ?? "#9aa3ad"),
    shirt: optionFor("shirt", avatar).color ?? "#c9a227",
    pants: optionFor("pants", avatar).color ?? "#9aa3ad",
    shoes: optionFor("shoes", avatar).color ?? "#f2efe9",
  };
}

export function patternId(avatar: Avatar): "solid" | "stripes" | "dots" | "checks" {
  const raw = optionFor("pattern", avatar).color;
  return raw === "stripes" || raw === "dots" || raw === "checks" ? raw : "solid";
}

/**
 * Ein Satz für die Vorlesehilfe am Porträt, z. B. „Figur: rundes Gesicht,
 * runde Augen, kurze braune Haare, blaues Shirt“.
 */
export function describeAvatar(avatar: Avatar): string {
  const parts: string[] = [optionFor("face", avatar).say, optionFor("eyes", avatar).say];

  const hair = optionFor("hair", avatar);
  if (hair.id === "zopf") {
    parts.push(`ein ${optionFor("hairColor", avatar).say.replace(/e$/, "er")} Zopf`);
  } else if (hair.id === "glatze") {
    parts.push("eine Glatze");
  } else {
    parts.push(`${hair.say} ${optionFor("hairColor", avatar).say} Haare`);
  }

  parts.push(optionFor("shirt", avatar).say);
  const pattern = patternId(avatar);
  if (pattern !== "solid") parts.push(optionFor("pattern", avatar).say);
  parts.push(optionFor("pants", avatar).say, optionFor("shoes", avatar).say);

  const glasses = optionFor("glasses", avatar);
  if (glasses.id !== "keine") parts.push(glasses.say);
  const beard = optionFor("beard", avatar);
  if (beard.id !== "keine") parts.push(beard.say);
  const hat = optionFor("hat", avatar);
  if (hat.id !== "keine") parts.push(hat.say);

  return `Figur: ${parts.join(", ")}`;
}

export interface AvatarViewer {
  personId: string;
  role: string;
}

/** Eine Person bearbeitet nur ihre eigene Figur; der Admin darf alle. */
export function canEditAvatar(viewer: AvatarViewer | null, targetId: string): boolean {
  if (!viewer) return false;
  if (viewer.personId === targetId) return true;
  return viewer.role === "ADMIN";
}
