/**
 * Datenbank-Seite der Mythic-Schlüssel: Bedingung prüfen, Schlüssel einmalig
 * je Woche gutschreiben, Stand lesen. Reine Regeln stehen in schluss.ts.
 */
import { prisma } from "../db";
import { todayKey, type DayKey } from "../date";
import { buildTaskViews } from "../haushalt/board";
import { loadSnapshot } from "../repo";
import {
  MYTHIC_KEY_REASON,
  WEEK_TROPHY_STATUS,
  evaluateWeekShare,
  previousWeek,
  type WeekShareStatus,
} from "./schluss";

export interface MythicKeyView {
  id: string;
  reason: string;
  weekKey: string;
  note: string | null;
  grantedAt: string;
  usedAt: string | null;
}

export interface MythicKeyOverview {
  available: number;
  used: number;
  keys: MythicKeyView[];
  weekShare: WeekShareStatus;
  weekTrophy: { state: "offen"; sentence: string };
}

function toKeyView(row: {
  id: string;
  reason: string;
  weekKey: string;
  note: string | null;
  grantedAt: Date;
  usedAt: Date | null;
}): MythicKeyView {
  return {
    id: row.id,
    reason: row.reason,
    weekKey: row.weekKey,
    note: row.note,
    grantedAt: row.grantedAt.toISOString(),
    usedAt: row.usedAt ? row.usedAt.toISOString() : null,
  };
}

/**
 * Prüft die abgeschlossene Vorwoche aus echten Daten (Erledigungen je
 * Bewohner) und schreibt den Schlüssel einmalig gut. Doppelte Aufrufe ändern
 * nichts, weil (reason, weekKey) eindeutig ist.
 */
export async function ensureWeeklyMythicKey(
  dayKey: DayKey = todayKey(),
): Promise<{ weekShare: WeekShareStatus; grantedNow: boolean }> {
  const week = previousWeek(dayKey);
  const snapshot = await loadSnapshot(week.to);
  const tasks = buildTaskViews(snapshot);
  const weekShare = evaluateWeekShare({
    people: snapshot.people,
    completions: snapshot.completions,
    tasks,
    dayKey: week.to,
  });
  if (!weekShare.granted) return { weekShare, grantedNow: false };

  const existing = await prisma.mythicKey.findUnique({
    where: {
      reason_weekKey: {
        reason: MYTHIC_KEY_REASON.weekShare,
        weekKey: weekShare.weekKey,
      },
    },
    select: { id: true },
  });
  if (existing) return { weekShare, grantedNow: false };

  await prisma.mythicKey.create({
    data: {
      reason: MYTHIC_KEY_REASON.weekShare,
      weekKey: weekShare.weekKey,
      note: weekShare.sentence,
    },
  });
  return { weekShare, grantedNow: true };
}

/** Schlüsselstand und Bedingungen für Konto, Handy und TV. */
export async function loadMythicKeyOverview(
  dayKey: DayKey = todayKey(),
): Promise<MythicKeyOverview> {
  const { weekShare } = await ensureWeeklyMythicKey(dayKey);
  const rows = await prisma.mythicKey.findMany({ orderBy: { grantedAt: "desc" }, take: 30 });
  const keys = rows.map((row) => toKeyView(row));
  return {
    available: keys.filter((key) => key.usedAt === null).length,
    used: keys.filter((key) => key.usedAt !== null).length,
    keys,
    weekShare,
    weekTrophy: WEEK_TROPHY_STATUS,
  };
}
