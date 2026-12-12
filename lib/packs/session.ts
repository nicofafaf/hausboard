/**
 * Kurzlebiger Riss-Stand für Handy und TV. Der Stand liegt in der Datenbank,
 * damit mehrere Prozesse denselben Riss sehen: das Handy schreibt, der TV liest.
 *
 * Ein Datensatz je Code. Nach 30 Minuten Ruhe fällt er raus.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { isPackTier, type PackTier } from "./tiers";
import { cardLookFromName, type PackCardView } from "./cards";

export type PackPhase = "zu" | "riss" | "offen";

export interface PackSessionCard extends PackCardView {}

export interface PackSessionState {
  code: string;
  tier: PackTier;
  serial: string;
  phase: PackPhase;
  progress: number;
  notches: number;
  cards: PackSessionCard[];
  createdAt: number;
  updatedAt: number;
}

/** Nach dieser Ruhezeit ist eine Sitzung abgelaufen. */
export const PACK_SESSION_TTL_MS = 30 * 60 * 1000;
export const PACK_SESSION_MAX_CARDS = 7;
export const PACK_SESSION_NOTCHES = 7;

/** Ein Datensatz aus der Tabelle, so wie Prisma ihn liefert. */
export interface PackSessionRow {
  code: string;
  tier: string;
  serial: string;
  progress: number;
  notches: number;
  phase: string;
  cards: unknown;
  createdAt: Date;
  updatedAt: Date;
}

export type PackSessionPatch = Partial<
  Pick<PackSessionState, "phase" | "progress" | "notches" | "cards">
>;

function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function clampNotches(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(PACK_SESSION_NOTCHES, Math.max(0, Math.round(value)));
}

export function packSessionFresh(updatedAt: Date | number, now = Date.now()): boolean {
  const stamp = updatedAt instanceof Date ? updatedAt.getTime() : updatedAt;
  return now - stamp < PACK_SESSION_TTL_MS;
}

export function packSessionPhase(value: unknown): PackPhase {
  return value === "offen" || value === "riss" ? value : "zu";
}

/** Karten aus dem JSON-Feld prüfen: nur brauchbare Einträge, höchstens sieben. */
export function packSessionCards(value: unknown): PackSessionCard[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((card): card is Record<string, unknown> => typeof card === "object" && card !== null)
    .filter((card) => typeof card.name === "string" && typeof card.recipeId === "string")
    .slice(0, PACK_SESSION_MAX_CARDS)
    .map((card) => {
      const recipeId = String(card.recipeId).slice(0, 80);
      const name = String(card.name).slice(0, 120);
      const look = cardLookFromName({ recipeId, name });
      const ingredients = Array.isArray(card.ingredients)
        ? card.ingredients
            .filter(
              (entry): entry is Record<string, unknown> =>
                typeof entry === "object" && entry !== null,
            )
            .filter((entry) => typeof entry.name === "string")
            .slice(0, 12)
            .map((entry) => ({
              name: String(entry.name).slice(0, 80),
              quantity:
                typeof entry.quantity === "string" ? entry.quantity.slice(0, 40) : null,
            }))
        : [];
      const portions =
        typeof card.portions === "number" && card.portions > 0 && card.portions <= 12
          ? Math.round(card.portions)
          : 4;
      return {
        recipeId,
        name,
        stage: String(card.stage ?? "alltag").slice(0, 40),
        tier: (typeof card.tier === "string" && isPackTier(card.tier) ? card.tier : "bronze") as PackTier,
        isNew: card.isNew !== false,
        duplicate: card.duplicate === true,
        timeMinutes: typeof card.timeMinutes === "number" ? card.timeMinutes : null,
        category:
          typeof card.category === "string" && card.category
            ? card.category.slice(0, 60)
            : look.category,
        categoryId:
          typeof card.categoryId === "string" && card.categoryId
            ? card.categoryId.slice(0, 40)
            : look.categoryId,
        accent:
          typeof card.accent === "string" && card.accent
            ? card.accent.slice(0, 20)
            : look.accent,
        garnishIndex:
          typeof card.garnishIndex === "number" ? card.garnishIndex : look.garnishIndex,
        hash: typeof card.hash === "number" ? card.hash : look.hash,
        ingredients,
        portions,
        serial: typeof card.serial === "string" ? card.serial.slice(0, 40) : "",
      };
    });
}

export function packSessionToState(row: PackSessionRow): PackSessionState {
  return {
    code: row.code,
    tier: (isPackTier(row.tier) ? row.tier : "bronze") as PackTier,
    serial: row.serial,
    phase: packSessionPhase(row.phase),
    progress: clampProgress(row.progress),
    notches: clampNotches(row.notches),
    cards: packSessionCards(row.cards),
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

/** Ein Teil-Update lässt fehlende Felder beim alten Stand. */
export function packSessionPatch(row: PackSessionRow, patch: PackSessionPatch) {
  return {
    phase: patch.phase === undefined ? packSessionPhase(row.phase) : packSessionPhase(patch.phase),
    progress: patch.progress === undefined ? clampProgress(row.progress) : clampProgress(patch.progress),
    notches: patch.notches === undefined ? clampNotches(row.notches) : clampNotches(patch.notches),
    cards: patch.cards === undefined ? packSessionCards(row.cards) : packSessionCards(patch.cards),
  };
}

/** Alte Sitzungen entfernen. Läuft beim Anlegen einer neuen Sitzung. */
export async function prunePackSessions(now = Date.now()): Promise<number> {
  const result = await prisma.packSession.deleteMany({
    where: { updatedAt: { lt: new Date(now - PACK_SESSION_TTL_MS) } },
  });
  return result.count;
}

export async function createPackSession(input: {
  tier: PackTier;
  serial: string;
  cards?: PackSessionCard[];
}): Promise<PackSessionState> {
  await prunePackSessions();
  const cards = packSessionCards(input.cards ?? []);
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    try {
      const row = await prisma.packSession.create({
        data: {
          code,
          tier: input.tier,
          serial: String(input.serial).slice(0, 40),
          progress: 0,
          notches: 0,
          phase: "zu",
          cards: cards as unknown as Prisma.InputJsonValue,
        },
      });
      return packSessionToState(row);
    } catch (error) {
      // Nur ein belegter Code wird neu gewürfelt; alles andere ist ein Fehler.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    }
  }
  throw new Error("Kein freier TV-Code.");
}

export async function getPackSession(code: string): Promise<PackSessionState | null> {
  const row = await prisma.packSession.findUnique({ where: { code } });
  if (!row) return null;
  if (!packSessionFresh(row.updatedAt)) {
    await prisma.packSession.deleteMany({ where: { code } });
    return null;
  }
  return packSessionToState(row);
}

export async function updatePackSession(
  code: string,
  patch: PackSessionPatch,
): Promise<PackSessionState | null> {
  const row = await prisma.packSession.findUnique({ where: { code } });
  if (!row) return null;
  if (!packSessionFresh(row.updatedAt)) {
    await prisma.packSession.deleteMany({ where: { code } });
    return null;
  }
  const next = packSessionPatch(row, patch);
  const updated = await prisma.packSession.update({
    where: { code },
    data: { ...next, cards: next.cards as unknown as Prisma.InputJsonValue },
  });
  return packSessionToState(updated);
}
