/**
 * W5 P2: Eigene Activity-Begriffe der Familie.
 *
 * Reine Regeln (Länge, Zeichen, Dopplungen) plus kleine Lader für die
 * Datenbank. Eigene Wörter landen als zusätzliche Begriffe im Deck der
 * Partie (activityDeck) und tragen die Kategorie reihum, damit sie in
 * Zeichnen, Pantomime und Beschreiben vorkommen können.
 */
import { prisma } from "../db";
import { ACTIVITY_CATEGORIES, ACTIVITY_TERMS, normalizeTerm, type ActivityCategory, type ActivityDifficulty, type ActivityTerm } from "./pool";
import { BEGRIFFE } from "./begriffe";

export const EIGEN_MIN_LAENGE = 2;
export const EIGEN_MAX_LAENGE = 40;

export type EigenenBegriffFehler = "leer" | "zu_kurz" | "zu_lang" | "zeichen" | "dopplung";

export const EIGENE_FEHLER_TEXT: Record<EigenenBegriffFehler, string> = {
  leer: "Bitte einen Begriff eintragen.",
  zu_kurz: `Der Begriff braucht mindestens ${EIGEN_MIN_LAENGE} Zeichen.`,
  zu_lang: `Der Begriff darf höchstens ${EIGEN_MAX_LAENGE} Zeichen haben.`,
  zeichen: "Nur Buchstaben, Ziffern, Leerzeichen und Bindestrich.",
  dopplung: "Den Begriff gibt es schon.",
};

export type EigenenBegriffPruefung =
  | { ok: true; wert: string; normal: string }
  | { ok: false; code: EigenenBegriffFehler; message: string };

/** Buchstaben (auch Umlaute), Ziffern, Leerzeichen, Bindestrich; keine Emojis. */
const ERLAUBT = /^[\p{L}\p{N}][\p{L}\p{N} \-]*$/u;

/** Eingabe säubern: Ränder weg, mehrfache Leerzeichen zu einem. */
export function saubereEingabe(roh: string): string {
  return String(roh ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Prüft einen neuen eigenen Begriff gegen Länge, Zeichen und Dopplungen
 * (gegen die Bibliothek und gegen die schon vorhandenen eigenen Begriffe).
 */
export function pruefeEigenenBegriff(
  roh: string,
  vorhandeneEigene: readonly string[] = [],
  bibliothek: readonly string[] = standardBibliothek(),
): EigenenBegriffPruefung {
  const wert = saubereEingabe(roh);
  if (wert.length === 0) return { ok: false, code: "leer", message: EIGENE_FEHLER_TEXT.leer };
  if (wert.length < EIGEN_MIN_LAENGE) return { ok: false, code: "zu_kurz", message: EIGENE_FEHLER_TEXT.zu_kurz };
  if (wert.length > EIGEN_MAX_LAENGE) return { ok: false, code: "zu_lang", message: EIGENE_FEHLER_TEXT.zu_lang };
  if (!ERLAUBT.test(wert)) return { ok: false, code: "zeichen", message: EIGENE_FEHLER_TEXT.zeichen };
  const normal = normalizeTerm(wert);
  const bekannt = new Set<string>();
  for (const eintrag of bibliothek) bekannt.add(normalizeTerm(eintrag));
  for (const eintrag of vorhandeneEigene) bekannt.add(normalizeTerm(eintrag));
  if (bekannt.has(normal)) return { ok: false, code: "dopplung", message: EIGENE_FEHLER_TEXT.dopplung };
  return { ok: true, wert, normal };
}

let bibliothekMerker: string[] | null = null;

/** Alle Begriffe der bestehenden Bibliothek (Pool und Stufen-Bibliothek). */
export function standardBibliothek(): string[] {
  if (bibliothekMerker) return bibliothekMerker;
  const namen: string[] = [];
  for (const eintrag of ACTIVITY_TERMS) namen.push(eintrag.term);
  for (const eintrag of BEGRIFFE) namen.push(eintrag.begriff);
  bibliothekMerker = namen;
  return namen;
}

export interface EigenenBegriffEintrag {
  id: string;
  begriff: string;
  stufe: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

function stufeSicher(wert: number): 3 | 4 | 5 {
  return wert === 4 || wert === 5 ? wert : 3;
}

function kategoriereihum(index: number): ActivityCategory {
  return ACTIVITY_CATEGORIES[index % ACTIVITY_CATEGORIES.length]!;
}

/**
 * Eigene Begriffe als Activity-Begriffe: je Wort eine Kategorie reihum,
 * Schwierigkeit leicht, Kennung mit Präfix „eigen:“. Dopplungen zur Basis
 * werden nicht übernommen.
 */
export function eigeneAlsActivityTerms(
  eigene: readonly { id: string; begriff: string; stufe?: number | null }[],
  basis: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityTerm[] {
  const vorhanden = new Set<string>();
  for (const eintrag of basis) vorhanden.add(normalizeTerm(eintrag.term));
  const out: ActivityTerm[] = [];
  let index = 0;
  for (const eintrag of eigene) {
    const term = saubereEingabe(eintrag.begriff);
    if (!term) continue;
    const normal = normalizeTerm(term);
    if (vorhanden.has(normal)) continue;
    vorhanden.add(normal);
    const difficulty: ActivityDifficulty = "leicht";
    out.push({
      id: `eigen:${eintrag.id}`,
      term,
      category: kategoriereihum(index),
      difficulty,
      thema: "eigene",
      stufe: stufeSicher(eintrag.stufe ?? 3),
    });
    index += 1;
  }
  return out;
}

/** Basis-Pool plus eigene Begriffe – die eine Mischfunktion für die Partie. */
export function mischeEigeneBegriffe(
  basis: readonly ActivityTerm[],
  eigene: readonly { id: string; begriff: string; stufe?: number | null }[],
): ActivityTerm[] {
  return [...basis, ...eigeneAlsActivityTerms(eigene, basis)];
}

/** Alle eigenen Begriffe mit Ersteller-Name, neueste zuerst; ohne DB ruhig leer. */
export async function ladeEigeneBegriffe(): Promise<EigenenBegriffEintrag[]> {
  try {
    const rows = await prisma.activityEigenerBegriff.findMany({
      orderBy: { createdAt: "desc" },
      include: { createdBy: { select: { name: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      begriff: row.begriff,
      stufe: row.stufe,
      createdById: row.createdById,
      createdByName: row.createdBy?.name ?? "Unbekannt",
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

/** Eigene Begriffe für eine Partie (nur gültige, gegen die Bibliothek geprüft). */
export async function ladeEigeneActivityTerms(): Promise<ActivityTerm[]> {
  const eigene = await ladeEigeneBegriffe();
  return eigeneAlsActivityTerms(eigene);
}
