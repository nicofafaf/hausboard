/**
 * TV-Bild in der Fernbedienung: Trefferzuordnung Tipp → Ziel.
 *
 * Das Bild ist ein 16:9-Abbild der TV-Bühne. Koordinaten sind auf 0…1
 * normiert (x nach rechts, y nach unten). Jedes bedienbare Ziel hat einen
 * Rahmen und einen Befehl; ein Tipp trifft das nächste Ziel. Reine Regeln,
 * ohne DOM, damit jede Zuordnung einzeln prüfbar bleibt.
 */
import { TV_REMOTE_AREAS, type TvRemoteArea, type TvRemoteCommand } from "./remote";

export interface MirrorRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type MirrorAction =
  | { kind: "area"; area: TvRemoteArea }
  | { kind: "ok" };

export interface MirrorTarget {
  id: string;
  label: string;
  rect: MirrorRect;
  action: MirrorAction;
}

/**
 * Feste Aufteilung des 16:9-Bilds: oben Inhalt, unten das Bereichs-Dock.
 * Das Dock liegt wie am TV unten; am Handy stehen die elf Bereiche in drei
 * Reihen à vier, damit die Beschriftung lesbar bleibt.
 */
export const MIRROR_CONTENT_RECT: MirrorRect = { x: 0.04, y: 0.05, w: 0.92, h: 0.64 };
export const MIRROR_DOCK: {
  x: number;
  y: number;
  w: number;
  h: number;
  cols: number;
  rows: number;
  gapX: number;
  gapY: number;
} = {
  x: 0.05,
  y: 0.72,
  w: 0.9,
  h: 0.24,
  cols: 4,
  rows: 3,
  gapX: 0.012,
  gapY: 0.012,
};

/** Alle Ziele im Bild: der Inhalt (OK) und jede Bereichstaste im Dock. */
export function buildMirrorTargets(): MirrorTarget[] {
  const targets: MirrorTarget[] = [
    {
      id: "content",
      label: "Inhalt",
      rect: { ...MIRROR_CONTENT_RECT },
      action: { kind: "ok" },
    },
  ];
  const { cols, rows, x, y, w, h, gapX, gapY } = MIRROR_DOCK;
  const itemW = (w - gapX * (cols - 1)) / cols;
  const itemH = (h - gapY * (rows - 1)) / rows;
  TV_REMOTE_AREAS.forEach((area, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    targets.push({
      id: `area:${area.id}`,
      label: area.label,
      rect: {
        x: x + col * (itemW + gapX),
        y: y + row * (itemH + gapY),
        w: itemW,
        h: itemH,
      },
      action: { kind: "area", area: area.id },
    });
  });
  return targets;
}

/** Abstand eines Punkts zum Rechteck; 0, wenn der Punkt darin liegt. */
function rectDistance(rect: MirrorRect, x: number, y: number): number {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w));
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

/**
 * Nächstes bedienbares Ziel für einen Tipp bei (x, y) in 0…1.
 * Liegt der Tipp in einem Ziel, ist der Abstand 0; sonst gewinnt das nächste.
 * Bei gleichem Abstand gewinnt das kleinere Ziel (die Docktaste vor dem Inhalt).
 */
export function hitMirrorTarget(
  targets: readonly MirrorTarget[],
  x: number,
  y: number,
): MirrorTarget | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  let best: MirrorTarget | null = null;
  let bestDistance = Infinity;
  let bestArea = Infinity;
  for (const target of targets) {
    const distance = rectDistance(target.rect, x, y);
    const area = target.rect.w * target.rect.h;
    if (
      distance < bestDistance - 1e-9 ||
      (Math.abs(distance - bestDistance) <= 1e-9 && area < bestArea - 1e-9)
    ) {
      best = target;
      bestDistance = distance;
      bestArea = area;
    }
  }
  return best;
}

/** Ziel direkt aus einem Tipp im Bild bestimmen. */
export function mirrorActionAt(x: number, y: number): MirrorAction | null {
  const target = hitMirrorTarget(buildMirrorTargets(), x, y);
  if (!target) return null;
  return target.action;
}

/** Aktion in den bestehenden Fernbedienungsbefehl übersetzen. */
export function mirrorCommand(action: MirrorAction): TvRemoteCommand {
  if (action.kind === "area") return { kind: "area", area: action.area };
  return { kind: "ok" };
}
