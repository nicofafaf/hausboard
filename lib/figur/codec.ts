/**
 * Lesen, Prüfen und Speichern der Figurenwerte.
 *
 * Gespeichert wird ausschließlich JSON mit Versionsfeld (`v`). Fehlende Felder
 * bekommen Standardwerte, unbekannte Werte werden begrenzt oder ersetzt – eine
 * alte Figur bricht nie. Alte Seeds aus Phase 1 (`lib/avatar.ts`) werden beim
 * Lesen auf Figurenwerte abgebildet.
 */
import { DEFAULT_AVATAR, encodeAvatar, isAvatarSeed, parseAvatarSeed, type Avatar } from "../avatar";
import type { CharacterStyles } from "../characters/assets";
import {
  BART_IDS,
  BRILLEN_IDS,
  FRISUR_IDS,
  HAARFARB_IDS,
  HOSENFARB_IDS,
  KEIN_BART,
  KEINE_BRILLE,
  KLEIDUNGSFARB_IDS,
  MUSTER_IDS,
  OBERTEIL_IDS,
  SCHUHFARB_IDS,
} from "./teile";
import {
  FIGUR_VERSION,
  KOERPER_REGELN,
  KOPF_REGELN,
  REGLER_MAX,
  REGLER_MIN,
  type FigurKopf,
  type FigurKoerper,
  type FigurTeile,
  type FigurWerte,
  type KoerperReglerId,
  type KopfReglerId,
} from "./typen";

/** Rundet auf das 0,05-Raster und hält den Bereich -1..1 ein. */
export function normalisiereWert(wert: unknown, fallback = 0): number {
  if (typeof wert !== "number" || !Number.isFinite(wert)) return fallback;
  const begrenzt = Math.min(REGLER_MAX, Math.max(REGLER_MIN, wert));
  const gerastert = Math.round(begrenzt * 20) / 20;
  return Object.is(gerastert, -0) ? 0 : gerastert;
}

export function standardFigur(): FigurWerte {
  const kopf = {} as FigurKopf;
  for (const regler of KOPF_REGELN) kopf[regler.id] = 0;
  const koerper = {} as FigurKoerper;
  for (const regler of KOERPER_REGELN) koerper[regler.id] = 0;
  return {
    kopf,
    koerper,
    teile: {
      frisur: "kurz",
      haarfarbe: "braun",
      bart: KEIN_BART,
      brille: KEINE_BRILLE,
      oberteil: "hemd",
      oberfarbe: "messing",
      hose: "dunkel",
      muster: "uni",
      schuhe: "dunkel",
    },
  };
}

function waehleKennung(wert: unknown, erlaubt: readonly string[], fallback: string): string {
  return typeof wert === "string" && erlaubt.includes(wert) ? wert : fallback;
}

function normalisiereTeile(roh: unknown, basis: FigurTeile): FigurTeile {
  const quelle = roh && typeof roh === "object" ? (roh as Record<string, unknown>) : {};
  return {
    frisur: waehleKennung(quelle.frisur, FRISUR_IDS, basis.frisur),
    haarfarbe: waehleKennung(quelle.haarfarbe, HAARFARB_IDS, basis.haarfarbe),
    bart: waehleKennung(quelle.bart, [KEIN_BART, ...BART_IDS], basis.bart),
    brille: waehleKennung(quelle.brille, [KEINE_BRILLE, ...BRILLEN_IDS], basis.brille),
    oberteil: waehleKennung(quelle.oberteil, OBERTEIL_IDS, basis.oberteil),
    oberfarbe: waehleKennung(quelle.oberfarbe, KLEIDUNGSFARB_IDS, basis.oberfarbe),
    hose: waehleKennung(quelle.hose, HOSENFARB_IDS, basis.hose),
    muster: waehleKennung(quelle.muster, MUSTER_IDS, basis.muster),
    schuhe: waehleKennung(quelle.schuhe, SCHUHFARB_IDS, basis.schuhe),
  };
}

/** Baut aus beliebigem JSON eine vollständige, gültige Figur. */
export function parseFigur(input: unknown): FigurWerte {
  const basis = standardFigur();
  let quelle: unknown = input;

  if (typeof input === "string") {
    const text = input.trim();
    if (!text) return basis;
    if (isAvatarSeed(text)) return figurAusSeed(text);
    try {
      quelle = JSON.parse(text);
    } catch {
      return basis;
    }
  }

  if (!quelle || typeof quelle !== "object") return basis;
  const roh = quelle as Record<string, unknown>;
  const rohKopf = roh.kopf && typeof roh.kopf === "object" ? (roh.kopf as Record<string, unknown>) : {};
  const rohKoerper =
    roh.koerper && typeof roh.koerper === "object" ? (roh.koerper as Record<string, unknown>) : {};

  const kopf = { ...basis.kopf };
  for (const regler of KOPF_REGELN) {
    kopf[regler.id] = normalisiereWert(rohKopf[regler.id], basis.kopf[regler.id]);
  }
  const koerper = { ...basis.koerper };
  for (const regler of KOERPER_REGELN) {
    koerper[regler.id] = normalisiereWert(rohKoerper[regler.id], basis.koerper[regler.id]);
  }

  return { kopf, koerper, teile: normalisiereTeile(roh.teile, basis.teile) };
}

/** Nur Reglerwerte und Kennungen, mit Versionsfeld. */
export function serialisiereFigur(werte: FigurWerte): string {
  const sauber = parseFigur(werte);
  return JSON.stringify({
    v: FIGUR_VERSION,
    kopf: sauber.kopf,
    koerper: sauber.koerper,
    teile: sauber.teile,
  });
}

function zufallsIndex(anzahl: number, random: () => number): number {
  const roll = Math.min(Math.max(random(), 0), 0.999999);
  return Math.floor(roll * anzahl);
}

function zufallsWert(random: () => number): number {
  return normalisiereWert((zufallsIndex(41, random) - 20) / 20);
}

/** Zufallsfigur: alle Regler auf dem 0,05-Raster, alle Teile gültig. */
export function zufallsFigur(random: () => number = Math.random): FigurWerte {
  const basis = standardFigur();
  const kopf = { ...basis.kopf };
  for (const regler of KOPF_REGELN) kopf[regler.id] = zufallsWert(random);
  const koerper = { ...basis.koerper };
  for (const regler of KOERPER_REGELN) koerper[regler.id] = zufallsWert(random);
  return {
    kopf,
    koerper,
    teile: {
      frisur: FRISUR_IDS[zufallsIndex(FRISUR_IDS.length, random)]!,
      haarfarbe: HAARFARB_IDS[zufallsIndex(HAARFARB_IDS.length, random)]!,
      bart: [KEIN_BART, ...BART_IDS][zufallsIndex(BART_IDS.length + 1, random)]!,
      brille: [KEINE_BRILLE, ...BRILLEN_IDS][zufallsIndex(BRILLEN_IDS.length + 1, random)]!,
      oberteil: OBERTEIL_IDS[zufallsIndex(OBERTEIL_IDS.length, random)]!,
      oberfarbe: KLEIDUNGSFARB_IDS[zufallsIndex(KLEIDUNGSFARB_IDS.length, random)]!,
      hose: HOSENFARB_IDS[zufallsIndex(HOSENFARB_IDS.length, random)]!,
      muster: MUSTER_IDS[zufallsIndex(MUSTER_IDS.length, random)]!,
      schuhe: SCHUHFARB_IDS[zufallsIndex(SCHUHFARB_IDS.length, random)]!,
    },
  };
}

const FRISUR_AUS_HAAR: Record<Avatar["hair"], string> = {
  0: "kurz",
  1: "bob",
  2: "lang",
  3: "lockig",
  4: "zopf",
  5: "glatze",
};

const HAARFARBE_AUS_SEED = ["schwarz", "braun", "blond", "rot", "grau", "weiss"] as const;
const BART_AUS_SEED = [KEIN_BART, "schnauzer", "kinnbart", "vollbart"] as const;
const BRILLE_AUS_SEED = [KEINE_BRILLE, "rund", "eckig", "sonnenbrille"] as const;
const FARBE_AUS_SHIRT = ["salbei", "rost", "salbei", "messing", "grau", "grau"] as const;
const HOSE_AUS_SEED = ["dunkel", "dunkel", "grau", "holz"] as const;
const MUSTER_AUS_SEED = ["uni", "streifen", "punkte", "karo"] as const;
const SCHUH_AUS_SEED = ["hell", "dunkel", "holz", "salbei"] as const;

const FRISUR_AUS_TEIL: Record<string, string> = {
  hair_buns: "dutt",
  hair_buzzed: "kurz",
  hair_buzzed_female: "kurz",
  hair_long: "lang",
  hair_simple_parted: "seitenscheitel",
};

function wertAusIndex(index: number, stufen: number): number {
  // Index 0..stufen-1 auf -1..1 abbilden, auf 0,05 gerastert.
  const roh = stufen <= 1 ? 0 : (index / (stufen - 1)) * 2 - 1;
  return normalisiereWert(roh);
}

/** Alte Figur (Seed aus Phase 1, optional mit 3D-Teilen) auf W3 abbilden. */
export function figurAusSeed(seed: string | null | undefined, styles?: CharacterStyles | null): FigurWerte {
  if (!isAvatarSeed(seed)) return standardFigur();
  const avatar = parseAvatarSeed(seed);
  const basis = standardFigur();

  const kopf: FigurKopf = {
    kopfbreite: normalisiereWert([-0.3, 0, 0.4][avatar.face] ?? 0),
    kinn: normalisiereWert([-0.3, 0, 0.45][avatar.face] ?? 0),
    nase: 0,
    augenform: normalisiereWert([-0.2, 0.55, -0.5, 0.2][avatar.eyes] ?? 0),
    augenabstand: 0,
    mund: normalisiereWert([0.15, 0.5, -0.4, 0.4][avatar.mouth] ?? 0),
    brauen: normalisiereWert([0, 0.25, 0.15, 0.5][avatar.brows] ?? 0),
    hautton: wertAusIndex(avatar.skin, 5),
    wangen: 0,
  };
  const koerper: FigurKoerper = {
    groesse: normalisiereWert([-0.6, 0, 0.6][avatar.height] ?? 0),
    koerperbau: 0,
  };

  const teile: FigurTeile = {
    frisur: FRISUR_AUS_HAAR[avatar.hair] ?? "kurz",
    haarfarbe: HAARFARBE_AUS_SEED[avatar.hairColor] ?? "braun",
    bart: BART_AUS_SEED[avatar.beard] ?? KEIN_BART,
    brille: BRILLE_AUS_SEED[avatar.glasses] ?? KEINE_BRILLE,
    oberteil: "hemd",
    oberfarbe: FARBE_AUS_SHIRT[avatar.shirt] ?? "messing",
    hose: HOSE_AUS_SEED[avatar.pants] ?? "dunkel",
    muster: MUSTER_AUS_SEED[avatar.pattern] ?? "uni",
    schuhe: SCHUH_AUS_SEED[avatar.shoes] ?? "dunkel",
  };

  if (styles) {
    if (FRISUR_AUS_TEIL[styles.hair]) teile.frisur = FRISUR_AUS_TEIL[styles.hair]!;
    if (styles.beard === "beard_none") teile.bart = KEIN_BART;
    else if (styles.beard === "beard_full") teile.bart = "vollbart";
  }

  return parseFigur({ kopf, koerper, teile });
}

export interface FigurQuelle {
  figurJson?: string | null;
  avatarSeed?: string | null;
  hairStyle?: string | null;
  beardStyle?: string | null;
  bodyStyle?: string | null;
  browsStyle?: string | null;
}

/** Figur einer Person oder eines Spielers: W3-JSON zuerst, sonst alter Seed. */
export function figurAusPerson(quelle: FigurQuelle | null | undefined): FigurWerte {
  if (!quelle) return standardFigur();
  if (quelle.figurJson) {
    const parsed = parseFigur(quelle.figurJson);
    if (quelle.figurJson.trim().startsWith("{")) return parsed;
  }
  return figurAusSeed(quelle.avatarSeed, {
    body: quelle.bodyStyle ?? "body_male",
    hair: quelle.hairStyle ?? "hair_buzzed",
    beard: quelle.beardStyle ?? "beard_none",
    brows: quelle.browsStyle ?? "brows_regular",
  });
}

export const KOPF_REGEL_IDS: readonly KopfReglerId[] = KOPF_REGELN.map((entry) => entry.id);
export const KOERPER_REGEL_IDS: readonly KoerperReglerId[] = KOERPER_REGELN.map((entry) => entry.id);

/**
 * Rückweg für alte Anzeigen: W3-Werte als Seed der Phase 1. So bleibt die
 * Figur auch dort stimmig, wo noch der alte Seed gelesen wird.
 */
export function zuAltemSeed(werte: FigurWerte): string {
  const wert = parseFigur(werte);
  const k = wert.kopf;
  const t = wert.teile;
  const face = k.kinn > 0.2 || k.kopfbreite > 0.25 ? 2 : k.kinn < -0.15 || k.kopfbreite < -0.15 ? 0 : 1;
  const eyes = k.augenform > 0.3 ? 1 : k.augenform < -0.35 ? 2 : 0;
  const brows = k.brauen > 0.35 ? 3 : k.brauen > 0.1 ? 1 : k.brauen < -0.1 ? 2 : 0;
  const mouth = k.mund > 0.35 ? 1 : k.mund < -0.2 ? 2 : 0;
  const hair = Math.max(0, ["kurz", "bob", "lang", "lockig", "zopf", "glatze"].indexOf(t.frisur));
  const hairColor = Math.max(0, ["schwarz", "braun", "blond", "rot", "grau", "weiss"].indexOf(t.haarfarbe));
  const skin = Math.max(0, Math.min(4, Math.round(((k.hautton + 1) / 2) * 4)));
  const glasses = Math.max(0, ["keine", "rund", "eckig", "sonnenbrille"].indexOf(t.brille));
  const beard = Math.max(0, ["keine", "schnauzer", "kinnbart", "vollbart"].indexOf(t.bart));
  const shirt = t.oberfarbe === "rost" ? 1 : t.oberfarbe === "salbei" ? 2 : t.oberfarbe === "messing" ? 3 : t.oberfarbe === "licht" ? 0 : 5;
  const pattern = Math.max(0, ["uni", "streifen", "punkte", "karo"].indexOf(t.muster));
  const height = wert.koerper.groesse > 0.25 ? 2 : wert.koerper.groesse < -0.25 ? 0 : 1;
  const pants = t.hose === "grau" || t.hose === "hell" ? 2 : t.hose === "holz" ? 3 : 0;
  const shoes = t.schuhe === "hell" ? 0 : t.schuhe === "holz" ? 2 : t.schuhe === "salbei" ? 3 : 1;
  const avatar: Avatar = {
    ...DEFAULT_AVATAR,
    face,
    eyes,
    brows,
    mouth,
    hair,
    hairColor,
    skin,
    glasses,
    beard,
    shirt,
    pattern,
    height,
    hat: 0,
    pants,
    shoes,
  };
  return encodeAvatar(avatar);
}

const ALT_FRISUR: Record<string, string> = {
  glatze: "hair_buzzed",
  kurz: "hair_buzzed",
  seitenscheitel: "hair_simple_parted",
  bob: "hair_simple_parted",
  lang: "hair_long",
  dutt: "hair_buns",
  zopf: "hair_buns",
  lockig: "hair_buns",
  wuschel: "hair_simple_parted",
  schulter: "hair_long",
};

export function zuAltenStyles(werte: FigurWerte): CharacterStyles {
  const t = parseFigur(werte).teile;
  return {
    body: "body_male",
    hair: ALT_FRISUR[t.frisur] ?? "hair_buzzed",
    beard: t.bart === KEIN_BART ? "beard_none" : "beard_full",
    brows: "brows_regular",
  };
}
