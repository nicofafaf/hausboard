/**
 * Die echten 3D-Teile, die auf dem Server liegen: zwei Basis-Körper und die
 * Frisuren, Bärte und Augenbrauen aus dem Universal-Base-Characters-Paket.
 * Der Katalog ist die einzige Wahrheit für Pfad, Name und Vorgabe – Oberfläche,
 * Szene und Speicherung lesen ausschließlich hier.
 *
 * `fit` ist eine Empfehlung für die Reihenfolge der Kacheln, keine Sperre:
 * jede Person darf jedes Teil wählen.
 */
import { avatarModelFor, type AvatarModel } from "../avatar3d";
import { parseAvatarSeed, type Avatar, type AvatarFieldId } from "../avatar";

export type CharacterPartKind = "body" | "hair" | "beard" | "brows";

export interface CharacterAsset {
  id: string;
  kind: CharacterPartKind;
  /** Deutsch, wie es auf der Kachel steht. */
  label: string;
  /** Pfad ab der Serverwurzel; leer nur bei „kein Bart“. */
  path: string;
  /** Empfehlung aus dem Bestand – keine Sperre. */
  fit: AvatarModel | "all";
  /**
   * Für das 2D-Porträt: welche Seed-Frisur dieser Form am nächsten kommt.
   * So bleibt das Gesicht überall dasselbe, auch ohne 3D.
   */
  portrait: "kurz" | "bob" | "lang" | "lockig" | "zopf" | "glatze" | null;
  /** Kachel „ohne“ – rendert nur den Kopf. */
  none?: boolean;
}

export const CHARACTER_ASSETS: readonly CharacterAsset[] = [
  // Körper
  {
    id: "body_male",
    kind: "body",
    label: "Körper männlich",
    path: "/3d/char/base_male.glb",
    fit: "male",
    portrait: null,
  },
  {
    id: "body_female",
    kind: "body",
    label: "Körper weiblich",
    path: "/3d/char/base_female.glb",
    fit: "female",
    portrait: null,
  },
  // Frisuren – Reihenfolge wie im Bestand benannt.
  {
    id: "hair_buns",
    kind: "hair",
    label: "Dutt",
    path: "/3d/char/hair/Hair_Buns.glb",
    fit: "female",
    portrait: "zopf",
  },
  {
    id: "hair_buzzed",
    kind: "hair",
    label: "Kurz",
    path: "/3d/char/hair/Hair_Buzzed.glb",
    fit: "male",
    portrait: "kurz",
  },
  {
    id: "hair_buzzed_female",
    kind: "hair",
    label: "Kurz feminin",
    path: "/3d/char/hair/Hair_BuzzedFemale.glb",
    fit: "female",
    portrait: "kurz",
  },
  {
    id: "hair_long",
    kind: "hair",
    label: "Lang",
    path: "/3d/char/hair/Hair_Long.glb",
    fit: "female",
    portrait: "lang",
  },
  {
    id: "hair_simple_parted",
    kind: "hair",
    label: "Seitenscheitel",
    path: "/3d/char/hair/Hair_SimpleParted.glb",
    fit: "all",
    portrait: "bob",
  },
  // Bart
  {
    id: "beard_none",
    kind: "beard",
    label: "Kein Bart",
    path: "",
    fit: "all",
    portrait: null,
    none: true,
  },
  {
    id: "beard_full",
    kind: "beard",
    label: "Bart",
    path: "/3d/char/hair/Hair_Beard.glb",
    fit: "male",
    portrait: null,
  },
  // Augenbrauen
  {
    id: "brows_regular",
    kind: "brows",
    label: "Regulär",
    path: "/3d/char/hair/Eyebrows_Regular.glb",
    fit: "male",
    portrait: null,
  },
  {
    id: "brows_female",
    kind: "brows",
    label: "Feminin",
    path: "/3d/char/hair/Eyebrows_Female.glb",
    fit: "female",
    portrait: null,
  },
];

export interface CharacterPart {
  kind: CharacterPartKind;
  /** Kurz für Schritt-Zähler und Karten. */
  label: string;
  question: string;
  hint: string;
}

/** Die vier Kategorien in der Reihenfolge, in der sie abgefragt werden. */
export const CHARACTER_PARTS: readonly CharacterPart[] = [
  {
    kind: "body",
    label: "Körper",
    question: "Welcher Grundkörper?",
    hint: "Beide Körper tragen dieselben Frisuren und denselben Bart.",
  },
  {
    kind: "hair",
    label: "Frisur",
    question: "Welche Frisur?",
    hint: "Echte Modelle vom Server – am TV und am Handy dieselbe Figur.",
  },
  {
    kind: "beard",
    label: "Bart",
    question: "Bart oder nicht?",
    hint: "Der Bart sitzt am Kopf und wandert in jeder Ansicht mit.",
  },
  {
    kind: "brows",
    label: "Augenbrauen",
    question: "Welche Augenbrauen?",
    hint: "Feine Teile – im Porträt zählt nur die Nähe zur Frisur.",
  },
];

export interface CharacterStyles {
  body: string;
  hair: string;
  beard: string;
  brows: string;
}

/** Reihenfolge der Felder im Formular und in der Datenbank. */
export const STYLE_FIELDS = ["body", "hair", "beard", "brows"] as const;

export function assetsOf(kind: CharacterPartKind): readonly CharacterAsset[] {
  return CHARACTER_ASSETS.filter((asset) => asset.kind === kind);
}

export function assetById(id: string | null | undefined): CharacterAsset | undefined {
  if (!id) return undefined;
  return CHARACTER_ASSETS.find((asset) => asset.id === id);
}

/** Ein Teil nur, wenn es auch zur Kategorie gehört – sonst nichts. */
export function assetFor(kind: CharacterPartKind, id: string | null | undefined): CharacterAsset | undefined {
  const asset = assetById(id);
  return asset && asset.kind === kind ? asset : undefined;
}

export function partFor(kind: CharacterPartKind): CharacterPart {
  return CHARACTER_PARTS.find((part) => part.kind === kind) ?? CHARACTER_PARTS[0];
}

/** Seed-Frisur → nächstes echtes Modell. */
const HAIR_BY_SEED: Record<string, string> = {
  kurz: "hair_buzzed",
  bob: "hair_simple_parted",
  lang: "hair_long",
  lockig: "hair_buns",
  zopf: "hair_buns",
  glatze: "hair_buzzed",
};

function bodyFor(model: AvatarModel): string {
  return model === "female" ? "body_female" : "body_male";
}

/** Die 3D-Frisur, die zu einer Seed-Frisur gehört – ohne eigenes Menü. */
export function hairStyleFor(avatar: Avatar, body = "body_male"): string {
  if (avatar.hair === 0 && body === "body_female") return "hair_buzzed_female";
  return HAIR_BY_SEED[hairSeedName(avatar)] ?? "hair_simple_parted";
}

/** Bart und Brauen folgen der Seed-Auswahl; die GLBs haben je zwei Formen. */
export function beardStyleFor(avatar: Avatar): string {
  return avatar.beard === 0 ? "beard_none" : "beard_full";
}

export function browsStyleFor(avatar: Avatar): string {
  return avatar.brows >= 2 ? "brows_female" : "brows_regular";
}

/**
 * Eine Auswahl im Editor aktualisiert genau die betroffenen 3D-Teile. So gibt
 * es ein Menü je Einstellung und trotzdem sofort das passende Modell.
 */
export function stylesForField(
  avatar: Avatar,
  current: CharacterStyles,
  field: AvatarFieldId,
): CharacterStyles {
  if (field === "hair") return { ...current, hair: hairStyleFor(avatar, current.body) };
  if (field === "beard") return { ...current, beard: beardStyleFor(avatar) };
  if (field === "brows") return { ...current, brows: browsStyleFor(avatar) };
  return current;
}

/**
 * Sinnvolle Vorgabe aus der bestehenden Figur: derselbe Seed, der schon das
 * Porträt zeichnet, entscheidet über Körper, Frisur, Bart und Augenbrauen.
 * Wer noch nichts gewählt hat, steht damit nie vor einer leeren Stelle.
 */
export function defaultStyles(seedOrAvatar: string | Avatar | null | undefined): CharacterStyles {
  const avatar: Avatar =
    typeof seedOrAvatar === "string" || seedOrAvatar == null
      ? parseAvatarSeed(seedOrAvatar as string | null | undefined)
      : seedOrAvatar;
  const model = avatarModelFor(avatar);
  const hairSeed = avatar.hair;
  const hairId = hairSeed === 0 && model === "female" ? "hair_buzzed_female" : HAIR_BY_SEED[hairSeedName(avatar)];

  return {
    body: bodyFor(model),
    hair: assetFor("hair", hairId)?.id ?? "hair_simple_parted",
    beard: avatar.beard === 0 ? "beard_none" : "beard_full",
    brows: model === "female" ? "brows_female" : "brows_regular",
  };
}

const HAIR_NAMES = ["kurz", "bob", "lang", "lockig", "zopf", "glatze"] as const;

function hairSeedName(avatar: Avatar): string {
  return HAIR_NAMES[avatar.hair] ?? "kurz";
}

/**
 * Was in der Datenbank steht, ist nicht automatisch gültig: unbekannte oder
 * vertauschte Kennungen fallen still auf die Vorgabe zurück, damit eine alte
 * Zeile nie eine leere Figur ergibt.
 */
export function resolveStyles(
  input: Partial<Record<keyof CharacterStyles, unknown>> | null | undefined,
  seed: string | null | undefined,
): CharacterStyles {
  const fallback = defaultStyles(seed);
  if (!input) return fallback;
  const value = (kind: CharacterPartKind): string => {
    const raw = input[kind];
    if (typeof raw !== "string") return fallback[kind];
    const asset = assetFor(kind, raw);
    return asset ? asset.id : fallback[kind];
  };
  return {
    body: value("body"),
    hair: value("hair"),
    beard: value("beard"),
    brows: value("brows"),
  };
}

/** Formularwerte einlesen – dieselbe Prüfung wie aus der Datenbank. */
export function stylesFromForm(
  get: (name: string) => unknown,
  seed: string | null | undefined,
): CharacterStyles {
  const raw: Partial<Record<keyof CharacterStyles, unknown>> = {};
  for (const field of STYLE_FIELDS) raw[field] = get(field);
  return resolveStyles(raw, seed);
}

/** Fertige Werte für versteckte Formularfelder. */
export function styleFields(styles: CharacterStyles): Record<string, string> {
  return { ...styles };
}

/**
 * Dieselbe Figur fürs 2D-Porträt: nur die Frisur wird auf die nächstliegende
 * Seed-Form abgebildet, Haarfarbe und Gesicht bleiben unangetastet.
 */
export function avatarWithStyles(seedOrAvatar: string | Avatar | null | undefined, styles: CharacterStyles): Avatar {
  const avatar: Avatar =
    typeof seedOrAvatar === "string" || seedOrAvatar == null
      ? parseAvatarSeed(seedOrAvatar as string | null | undefined)
      : seedOrAvatar;
  const hairAsset = assetFor("hair", styles.hair);
  const portrait = hairAsset?.portrait;
  if (!portrait) return avatar;
  const index = HAIR_NAMES.indexOf(portrait);
  if (index < 0 || index === avatar.hair) return avatar;
  return { ...avatar, hair: index };
}

/** Kurz für Vorlesehilfen und Karten: „Lang · Bart“ oder „Kurz · kein Bart“. */
export function describeStyles(styles: CharacterStyles): string {
  const hair = assetFor("hair", styles.hair)?.label ?? "Frisur";
  const beard = assetFor("beard", styles.beard);
  const brows = assetFor("brows", styles.brows)?.label;
  const parts = [hair];
  if (beard && !beard.none) parts.push(beard.label);
  if (brows) parts.push(`Augenbrauen ${brows.toLocaleLowerCase("de-DE")}`);
  return parts.join(" · ");
}
