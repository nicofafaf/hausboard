/**
 * Spielfiguren für Activity: sechs feste Figuren (Avatare aus einem Seed) und
 * sechs gedämpfte Farbtöne. Die Farbe steht immer zusammen mit Name und Figur
 * – nie allein. Reine Daten, damit Handy und TV dieselbe Auswahl lesen.
 */
import { encodeAvatar, isAvatarSeed, type Avatar } from "@/lib/avatar";

export const ACTIVITY_FARBEN = [
  { key: "messing", label: "Messing", hex: "#c9a227" },
  { key: "licht", label: "Licht", hex: "#f2efe9" },
  { key: "grau", label: "Grau", hex: "#9aa3ad" },
  { key: "rost", label: "Rost", hex: "#a2453f" },
  { key: "moos", label: "Moos", hex: "#6f7c62" },
  { key: "sand", label: "Sand", hex: "#b99a6b" },
] as const;

export type ActivityFarbe = (typeof ACTIVITY_FARBEN)[number]["key"];

export const ACTIVITY_FARBE_KEYS: readonly ActivityFarbe[] = ACTIVITY_FARBEN.map(
  (entry) => entry.key,
);

export function isActivityFarbe(value: unknown): value is ActivityFarbe {
  return typeof value === "string" && ACTIVITY_FARBE_KEYS.includes(value as ActivityFarbe);
}

export function activityFarbeInfo(key: ActivityFarbe): (typeof ACTIVITY_FARBEN)[number] {
  return ACTIVITY_FARBEN.find((entry) => entry.key === key) ?? ACTIVITY_FARBEN[0];
}

/** Standardfarbe für die n-te Person, falls noch keine gewählt wurde. */
export function activityFarbeForIndex(index: number): ActivityFarbe {
  return ACTIVITY_FARBE_KEYS[((index % ACTIVITY_FARBE_KEYS.length) + ACTIVITY_FARBE_KEYS.length) % ACTIVITY_FARBE_KEYS.length]!;
}

function seedFor(avatar: Avatar): string {
  return encodeAvatar(avatar);
}

const FIGUR_AVATARE: ReadonlyArray<{ key: string; label: string; avatar: Avatar }> = [
  {
    key: "funke",
    label: "Funke",
    avatar: {
      face: 0, eyes: 0, brows: 0, mouth: 0, hair: 0, hairColor: 1, skin: 1,
      glasses: 0, beard: 0, shirt: 3, pattern: 0, height: 1, hat: 0, pants: 0, shoes: 0,
    },
  },
  {
    key: "feder",
    label: "Feder",
    avatar: {
      face: 1, eyes: 2, brows: 1, mouth: 0, hair: 2, hairColor: 2, skin: 0,
      glasses: 0, beard: 0, shirt: 1, pattern: 2, height: 1, hat: 0, pants: 2, shoes: 0,
    },
  },
  {
    key: "kiesel",
    label: "Kiesel",
    avatar: {
      face: 2, eyes: 1, brows: 2, mouth: 3, hair: 5, hairColor: 4, skin: 3,
      glasses: 0, beard: 2, shirt: 5, pattern: 0, height: 2, hat: 1, pants: 3, shoes: 2,
    },
  },
  {
    key: "kompass",
    label: "Kompass",
    avatar: {
      face: 0, eyes: 3, brows: 3, mouth: 1, hair: 3, hairColor: 0, skin: 4,
      glasses: 1, beard: 1, shirt: 4, pattern: 1, height: 1, hat: 3, pants: 1, shoes: 1,
    },
  },
  {
    key: "tinte",
    label: "Tinte",
    avatar: {
      face: 1, eyes: 0, brows: 1, mouth: 2, hair: 4, hairColor: 0, skin: 2,
      glasses: 2, beard: 3, shirt: 2, pattern: 3, height: 0, hat: 2, pants: 0, shoes: 3,
    },
  },
  {
    key: "laterne",
    label: "Laterne",
    avatar: {
      face: 2, eyes: 2, brows: 0, mouth: 3, hair: 1, hairColor: 5, skin: 1,
      glasses: 3, beard: 0, shirt: 0, pattern: 2, height: 2, hat: 4, pants: 2, shoes: 0,
    },
  },
];

export const ACTIVITY_FIGUREN = FIGUR_AVATARE.map((entry) => ({
  key: entry.key,
  label: entry.label,
  seed: seedFor(entry.avatar),
})) as ReadonlyArray<{ key: string; label: string; seed: string }>;

export type ActivityFigurKey = string;

export const ACTIVITY_FIGUR_KEYS: readonly ActivityFigurKey[] = ACTIVITY_FIGUREN.map(
  (entry) => entry.key,
);

export function isActivityFigur(value: unknown): value is ActivityFigurKey {
  return typeof value === "string" && ACTIVITY_FIGUR_KEYS.includes(value);
}

export function activityFigurInfo(key: ActivityFigurKey): (typeof ACTIVITY_FIGUREN)[number] {
  return ACTIVITY_FIGUREN.find((entry) => entry.key === key) ?? ACTIVITY_FIGUREN[0]!;
}

/** Der Avatar-Seed einer Figur; immer gültig, notfalls die erste Figur. */
export function activityFigurSeed(key: ActivityFigurKey): string {
  const seed = activityFigurInfo(key).seed;
  return isAvatarSeed(seed) ? seed : ACTIVITY_FIGUREN[0]!.seed;
}

/** Standardfigur für die n-te Person, falls noch keine gewählt wurde. */
export function activityFigurForIndex(index: number): ActivityFigurKey {
  return ACTIVITY_FIGUR_KEYS[((index % ACTIVITY_FIGUR_KEYS.length) + ACTIVITY_FIGUR_KEYS.length) % ACTIVITY_FIGUR_KEYS.length]!;
}
