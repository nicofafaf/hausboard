/**
 * W5 P9: Einkauf am TV. Reine Bausteine: aus der Einkaufsliste wird eine
 * ruhige, große Ansicht (offene zuerst, erledigte mit Haken), dazu ein
 * Stempel, an dem der TV erkennt, ob sich etwas geändert hat. Kein DB-Zugriff.
 */
import type { ShoppingItemView } from "@/lib/haushalt/shopping";

export interface TvEinkaufEintrag {
  id: string;
  name: string;
  menge: string | null;
  erledigt: boolean;
  dringend: boolean;
}

export interface TvEinkaufView {
  /** Offene Einträge, dringende zuerst, höchstens `max` Stück. */
  offen: TvEinkaufEintrag[];
  /** Erledigte Einträge mit Haken, höchstens `maxErledigt` Stück. */
  erledigt: TvEinkaufEintrag[];
  /** Weitere offene Einträge, die nicht mehr in die Liste passen. */
  weitere: number;
  offenAnzahl: number;
  erledigtAnzahl: number;
  /** Ändert sich, sobald sich Name, Menge, Haken oder Reihenfolge ändert. */
  stempel: string;
}

export const TV_EINKAUF_MAX = 5;
export const TV_EINKAUF_MAX_ERLEDIGT = 2;

function zuEintrag(item: ShoppingItemView): TvEinkaufEintrag {
  return {
    id: item.id,
    name: item.name.trim(),
    menge: item.quantity?.trim() || null,
    erledigt: item.done,
    dringend: Boolean(item.priority),
  };
}

/** Stabile Signatur über den sichtbaren Stand. */
export function einkaufStempel(offen: TvEinkaufEintrag[], erledigt: TvEinkaufEintrag[], weitere: number): string {
  const teil = (entry: TvEinkaufEintrag) =>
    `${entry.id}:${entry.name}:${entry.menge ?? ""}:${entry.erledigt ? 1 : 0}:${entry.dringend ? 1 : 0}`;
  return `${offen.map(teil).join("|")}#${erledigt.map(teil).join("|")}#${weitere}`;
}

/**
 * Baut die TV-Ansicht: gelöschte Einträge fallen weg, offene stehen oben
 * (dringend zuerst, dann in Eingabereihenfolge), erledigte darunter.
 */
export function buildTvEinkauf(
  items: readonly ShoppingItemView[],
  max: number = TV_EINKAUF_MAX,
  maxErledigt: number = TV_EINKAUF_MAX_ERLEDIGT,
): TvEinkaufView {
  const sichtbar = items.filter((item) => !item.deletedAt).map(zuEintrag);
  const alleOffen = sichtbar
    .filter((item) => !item.erledigt)
    .filter((item) => item.name.length > 0)
    .sort((a, b) => Number(b.dringend) - Number(a.dringend));
  const alleErledigt = sichtbar
    .filter((item) => item.erledigt)
    .filter((item) => item.name.length > 0)
    .sort((a, b) => Number(b.dringend) - Number(a.dringend));
  const offen = alleOffen.slice(0, Math.max(0, max));
  const erledigt = alleErledigt.slice(0, Math.max(0, maxErledigt));
  const weitere = Math.max(0, alleOffen.length - offen.length);
  return {
    offen,
    erledigt,
    weitere,
    offenAnzahl: alleOffen.length,
    erledigtAnzahl: alleErledigt.length,
    stempel: einkaufStempel(offen, erledigt, weitere),
  };
}

/** Kurze Zahl, z. B. „3 offen“ oder „Alles erledigt“. */
export function einkaufKopf(view: Pick<TvEinkaufView, "offenAnzahl">): string {
  if (view.offenAnzahl === 0) return "Alles erledigt";
  return view.offenAnzahl === 1 ? "1 offen" : `${view.offenAnzahl} offen`;
}

/** Resttext, z. B. „und 2 weitere“. */
export function einkaufWeitere(anzahl: number): string {
  if (anzahl <= 0) return "";
  return anzahl === 1 ? "und 1 weiterer" : `und ${anzahl} weitere`;
}
