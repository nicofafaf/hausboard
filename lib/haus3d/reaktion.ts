/**
 * Runde 55: einmalige Reaktionen im 3D-Haus. Die reinen Typen und der kleine
 * Warteschlangen-Speicher dürfen auf Server und Client laufen; die Reaktion
 * selbst läuft nur im 3D-Haus, einmal, höchstens 600 ms.
 */
export const REAKTION_DAUER_MS = 600;
export const REAKTION_EVENT = "hb:haus-reaktion";
export const REAKTION_SPEICHER = "hausboard_hausreaktion_queue_v1";
export const REAKTION_MAX_ALTER_MS = 15_000;

export type HausReaktionArt = "erledigt" | "angelegt";

export interface HausReaktion {
  id: string;
  art: HausReaktionArt;
  areaId: string;
  personId: string | null;
  taskId?: string;
  at: number;
}

export interface HausReaktionMeldung {
  art: HausReaktionArt;
  areaId: string;
  personId: string | null;
  taskId?: string;
}

interface GespeicherteReaktion extends HausReaktion {
  empfangenAt: number;
}

function lesen(): GespeicherteReaktion[] {
  if (typeof window === "undefined") return [];
  try {
    const roh = window.localStorage.getItem(REAKTION_SPEICHER);
    if (!roh) return [];
    const liste = JSON.parse(roh) as unknown;
    if (!Array.isArray(liste)) return [];
    return liste.filter(
      (eintrag): eintrag is GespeicherteReaktion =>
        Boolean(eintrag) &&
        typeof eintrag === "object" &&
        typeof (eintrag as GespeicherteReaktion).id === "string" &&
        typeof (eintrag as GespeicherteReaktion).areaId === "string" &&
        typeof (eintrag as GespeicherteReaktion).empfangenAt === "number",
    );
  } catch {
    return [];
  }
}

function schreiben(liste: GespeicherteReaktion[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REAKTION_SPEICHER, JSON.stringify(liste.slice(-8)));
  } catch {
    // Privater Modus: die Reaktion läuft trotzdem direkt über das Fenster-Ereignis.
  }
}

export function merkeHausReaktion(reaktion: HausReaktion): void {
  const jetzt = Date.now();
  const liste = lesen().filter(
    (eintrag) =>
      eintrag.id !== reaktion.id &&
      jetzt - eintrag.empfangenAt <= REAKTION_MAX_ALTER_MS &&
      eintrag.empfangenAt <= jetzt + 1000,
  );
  liste.push({ ...reaktion, empfangenAt: jetzt });
  schreiben(liste);
}

export function offeneHausReaktionen(): HausReaktion[] {
  const jetzt = Date.now();
  const liste = lesen().filter(
    (eintrag) =>
      jetzt - eintrag.empfangenAt <= REAKTION_MAX_ALTER_MS &&
      eintrag.empfangenAt <= jetzt + 1000,
  );
  schreiben(liste);
  return liste.map(({ empfangenAt: _empfangenAt, ...reaktion }) => reaktion);
}

export function verbraucheHausReaktion(id: string): void {
  const liste = lesen();
  const rest = liste.filter((eintrag) => eintrag.id !== id);
  if (rest.length !== liste.length) schreiben(rest);
}

export function baueHausReaktion(meldung: HausReaktionMeldung, at: number): HausReaktion {
  return {
    id: `${at}-${meldung.art}-${meldung.areaId}-${meldung.personId ?? "niemand"}-${meldung.taskId ?? ""}`,
    art: meldung.art,
    areaId: meldung.areaId,
    personId: meldung.personId,
    taskId: meldung.taskId,
    at,
  };
}
