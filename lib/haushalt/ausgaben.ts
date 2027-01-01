/**
 * W6 P11: Ausgaben. Kosten je Aufgabe oder Einkauf erfassen und je Monat
 * zusammenzählen. Reine Regeln ohne Datenbank: Eingabe, Anzeige, Monatssumme.
 */
import { prisma } from "../db";

/** Obergrenze: 99.999,99 € in Cent. */
export const AUSGABEN_MAX_CENT = 9_999_999;

export type BetragErgebnis = { ok: true; cents: number | null } | { ok: false; error: string };

/**
 * Liest einen Eurobetrag aus einem Formular: „12,50", „12.50", „12", leer = löschen.
 * Gibt Cent zurück oder einen ruhigen Fehlertext.
 */
export function parseEuroBetrag(raw: unknown): BetragErgebnis {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, "").replace(/€/g, "") : "";
  if (text === "") return { ok: true, cents: null };
  if (!/^\d{1,5}([.,]\d{1,2})?$/.test(text)) {
    return { ok: false, error: "Bitte einen Betrag wie 12,50 oder 12 eingeben." };
  }
  const [whole, frac = ""] = text.replace(",", ".").split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  if (!Number.isFinite(cents) || cents < 0 || cents > AUSGABEN_MAX_CENT) {
    return { ok: false, error: "Der Betrag ist zu groß (höchstens 99.999,99 €)." };
  }
  return { ok: true, cents };
}

/** Cent als deutscher Eurotext, z. B. „1.234,50 €"; null = „—". */
export function formatEuroCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "—";
  try {
    return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
  }
}

/** Formularwert für ein Eingabefeld, z. B. „12,50"; null = leer. */
export function centsZuEingabe(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** Monatsschlüssel „YYYY-MM" aus einem DayKey „YYYY-MM-DD". */
export function monatKey(dayKey: string): string {
  return typeof dayKey === "string" && dayKey.length >= 7 ? dayKey.slice(0, 7) : "";
}

/** Monatsschlüssel eines Zeitpunkts in Europe/Berlin. */
export function monatVonDatum(date: Date): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(date);
    const year = parts.find((part) => part.type === "year")?.value ?? "";
    const month = parts.find((part) => part.type === "month")?.value ?? "";
    return `${year}-${month}`;
  } catch {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  }
}

/** Monatsschlüssel um n Monate verschieben („2027-01", -1 → „2026-12"). */
export function monatPlus(monthKey: string, delta: number): string {
  const [yearRaw, monthRaw] = monthKey.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return monthKey;
  const index = year * 12 + (month - 1) + Math.trunc(delta);
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  return `${nextYear}-${String(nextMonth).padStart(2, "0")}`;
}

/** „2027-01" → „Januar 2027" (deutsch, ruhig). */
export function monatLabel(monthKey: string): string {
  const [yearRaw, monthRaw] = monthKey.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return monthKey;
  try {
    return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(year, month - 1, 1)),
    );
  } catch {
    return monthKey;
  }
}

export interface AusgabePosten {
  id: string;
  titel: string;
  art: "aufgabe" | "einkauf";
  cents: number;
  /** TagKey oder Monatsschlüssel, aus dem der Monat kommt. */
  monat: string;
}

export interface Monatssumme {
  monat: string;
  label: string;
  totalCents: number;
  anzahl: number;
}

/** Summen je Monat, neueste zuerst; Monate ohne Posten fehlen. */
export function summeJeMonat(posten: readonly AusgabePosten[]): Monatssumme[] {
  const map = new Map<string, { total: number; anzahl: number }>();
  for (const eintrag of posten) {
    if (!eintrag.monat || !Number.isFinite(eintrag.cents) || eintrag.cents <= 0) continue;
    const key = monatKey(eintrag.monat);
    if (!key) continue;
    const entry = map.get(key) ?? { total: 0, anzahl: 0 };
    entry.total += eintrag.cents;
    entry.anzahl += 1;
    map.set(key, entry);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([monat, entry]) => ({
      monat,
      label: monatLabel(monat),
      totalCents: entry.total,
      anzahl: entry.anzahl,
    }));
}

/** Summe eines einzelnen Monats; 0, wenn nichts erfasst ist. */
export function summeFuerMonat(posten: readonly AusgabePosten[], monat: string): Monatssumme {
  const treffer = summeJeMonat(posten).find((entry) => entry.monat === monat);
  return treffer ?? { monat, label: monatLabel(monat), totalCents: 0, anzahl: 0 };
}

/** Gesamtsumme aller Posten. */
export function summeGesamt(posten: readonly AusgabePosten[]): number {
  return posten.reduce((sum, posten) => (Number.isFinite(posten.cents) && posten.cents > 0 ? sum + posten.cents : sum), 0);
}

/**
 * Lädt die Ausgabenposten: erledigte Aufgaben (bestätigt oder automatisch) im
 * Monat der Erledigung und erledigte Einkäufe im Monat des Abhakens.
 */
export async function ladeAusgabenPosten(): Promise<AusgabePosten[]> {
  const [tasks, shopping] = await Promise.all([
    prisma.taskCompletion.findMany({
      where: {
        status: { in: ["CONFIRMED", "AUTO"] },
        task: { costCents: { not: null } },
      },
      select: {
        id: true,
        completedOn: true,
        task: { select: { title: true, costCents: true } },
      },
      orderBy: { completedOn: "desc" },
    }),
    prisma.shoppingItem.findMany({
      where: { done: true, deletedAt: null, costCents: { not: null } },
      select: { id: true, name: true, costCents: true, completedAt: true, createdAt: true },
      orderBy: { completedAt: "desc" },
    }),
  ]);

  const posten: AusgabePosten[] = [];
  for (const row of tasks) {
    const cents = row.task.costCents ?? 0;
    if (cents <= 0) continue;
    posten.push({ id: `t:${row.id}`, titel: row.task.title, art: "aufgabe", cents, monat: monatKey(row.completedOn) });
  }
  for (const row of shopping) {
    const cents = row.costCents ?? 0;
    if (cents <= 0) continue;
    const datum = row.completedAt ?? row.createdAt;
    posten.push({
      id: `e:${row.id}`,
      titel: row.name,
      art: "einkauf",
      cents,
      monat: monatVonDatum(datum),
    });
  }
  return posten;
}
