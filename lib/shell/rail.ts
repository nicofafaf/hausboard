/**
 * Die Schiene unten: sechs Segmente mit den Bereichsnamen.
 * Sie ersetzt den Zähler als Orientierung – sichtbar, ohne Zahl.
 */
import { AREAS, clampArea, type AreaDef, type AreaId } from "./areas";

export interface RailItem {
  id: AreaId;
  title: string;
  active: boolean;
}

/** Sechs Segmente, genau eines aktiv. */
export function buildRail(activeIndex: number, areas: AreaDef[] = AREAS): RailItem[] {
  const active = clampArea(activeIndex, areas.length);
  return areas.map((area, index) => ({
    id: area.id,
    title: area.title,
    active: index === active,
  }));
}

export function activeRailTitle(items: RailItem[]): string | null {
  return items.find((item) => item.active)?.title ?? null;
}
