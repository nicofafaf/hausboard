import { describe, expect, it } from "vitest";
import { buildStartBlocks } from "./startBlocks";

describe("Startblöcke", () => {
  const hero = { title: "Müll raus", hint: "Restmüll · heute", href: "/muell" };

  it("liefert genau drei Blöcke in der Reihenfolge Heute, Haus, Familie", () => {
    const blocks = buildStartBlocks({
      hero,
      openLabel: "29 offen · 71 Punkte offen",
      weekPoints: 10,
      topName: "Nico",
    });
    expect(blocks.map((block) => block.id)).toEqual(["heute", "haus", "familie"]);
    expect(blocks.map((block) => block.title)).toEqual(["Heute", "Haus", "Familie"]);
  });

  it("gibt jedem Block genau eine Zustandszeile und genau eine Aktion", () => {
    const blocks = buildStartBlocks({
      hero,
      openLabel: "29 offen · 71 Punkte offen",
      weekPoints: 10,
      topName: "Nico",
    });
    for (const block of blocks) {
      expect(block.state.length).toBeGreaterThan(0);
      expect(block.actionLabel.length).toBeGreaterThan(0);
      expect(block.href.startsWith("/")).toBe(true);
      expect(block.state).not.toContain("\n");
    }
  });

  it("nennt den wichtigsten Punkt im Heute-Block und führt zu Dein Tag", () => {
    const [heute] = buildStartBlocks({
      hero,
      openLabel: "nichts offen",
      weekPoints: 0,
      topName: null,
    });
    expect(heute.state).toBe("Müll raus · Restmüll · heute");
    expect(heute.actionLabel).toBe("Dein Tag");
    expect(heute.href).toBe("/tag");
  });

  it("zeigt den Familienstand ehrlich, auch ohne Punkte", () => {
    const withPoints = buildStartBlocks({
      hero,
      openLabel: "29 offen",
      weekPoints: 1,
      topName: "Selina",
    })[2];
    expect(withPoints.state).toBe("Selina vorn · 1 Punkt diese Woche");
    expect(withPoints.href).toBe("/woche");

    const without = buildStartBlocks({
      hero,
      openLabel: "29 offen",
      weekPoints: 0,
      topName: null,
    })[2];
    expect(without.state).toBe("Noch keine Punkte diese Woche");
  });
});
