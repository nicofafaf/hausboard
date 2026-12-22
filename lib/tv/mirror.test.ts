import { describe, expect, it } from "vitest";
import { TV_REMOTE_AREAS } from "./remote";
import {
  MIRROR_CONTENT_RECT,
  MIRROR_DOCK,
  buildMirrorTargets,
  hitMirrorTarget,
  mirrorActionAt,
  mirrorCommand,
} from "./mirror";

describe("TV-Bild: Trefferzuordnung Tipp → Ziel", () => {
  it("baut ein Ziel für den Inhalt und je eine Docktaste pro Bereich", () => {
    const targets = buildMirrorTargets();
    expect(targets).toHaveLength(TV_REMOTE_AREAS.length + 1);
    expect(targets[0]).toMatchObject({ id: "content", action: { kind: "ok" } });
    expect(targets.slice(1).map((t) => t.id)).toEqual(TV_REMOTE_AREAS.map((a) => `area:${a.id}`));
    // Alle Ziele liegen vollständig im 16:9-Bild.
    for (const target of targets) {
      expect(target.rect.x).toBeGreaterThanOrEqual(0);
      expect(target.rect.y).toBeGreaterThanOrEqual(0);
      expect(target.rect.x + target.rect.w).toBeLessThanOrEqual(1.0001);
      expect(target.rect.y + target.rect.h).toBeLessThanOrEqual(1.0001);
    }
  });

  it("trifft jede Docktaste an ihrer Mitte und übersetzt sie in den Bereich", () => {
    const targets = buildMirrorTargets();
    for (const area of TV_REMOTE_AREAS) {
      const target = targets.find((t) => t.id === `area:${area.id}`)!;
      const cx = target.rect.x + target.rect.w / 2;
      const cy = target.rect.y + target.rect.h / 2;
      expect(hitMirrorTarget(targets, cx, cy)?.id).toBe(`area:${area.id}`);
      expect(mirrorActionAt(cx, cy)).toEqual({ kind: "area", area: area.id });
      expect(mirrorCommand({ kind: "area", area: area.id })).toEqual({ kind: "area", area: area.id });
    }
  });

  it("trifft den Inhalt in der Mitte und oben, auch knapp am Rand", () => {
    expect(mirrorActionAt(0.5, 0.4)).toEqual({ kind: "ok" });
    expect(mirrorActionAt(0.1, 0.1)).toEqual({ kind: "ok" });
    expect(mirrorActionAt(0.95, MIRROR_CONTENT_RECT.y + MIRROR_CONTENT_RECT.h - 0.005)).toEqual({ kind: "ok" });
    expect(mirrorCommand({ kind: "ok" })).toEqual({ kind: "ok" });
  });

  it("nimmt außerhalb eines Ziels das nächste Ziel (Treffer auf das Nächste)", () => {
    // Knapp unter dem Inhalt, über der ersten Docktaste: die Docktaste ist näher.
    const first = buildMirrorTargets()[1];
    const x = first.rect.x + first.rect.w / 2;
    const y = (MIRROR_DOCK.y + MIRROR_CONTENT_RECT.y + MIRROR_CONTENT_RECT.h) / 2;
    expect(hitMirrorTarget(buildMirrorTargets(), x, y)?.id).toBe(first.id);
    // Ganz oben links ist der Inhalt am nächsten.
    expect(hitMirrorTarget(buildMirrorTargets(), -0.2, -0.1)?.id).toBe("content");
    // Ganz unten rechts liegt eine Docktaste näher als der Inhalt.
    const corner = hitMirrorTarget(buildMirrorTargets(), 1.2, 1.1);
    expect(corner?.id.startsWith("area:")).toBe(true);
  });

  it("verträgt leere Listen und ungültige Koordinaten", () => {
    expect(hitMirrorTarget([], 0.5, 0.5)).toBeNull();
    expect(hitMirrorTarget(buildMirrorTargets(), Number.NaN, 0.5)).toBeNull();
    expect(hitMirrorTarget(buildMirrorTargets(), 0.5, Number.POSITIVE_INFINITY)).toBeNull();
  });
});
