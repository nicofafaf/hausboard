import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { queueE2eOptionen } from "../scripts/lib/queue-e2e.mjs";

describe("W26 P4: Queue-E2E Optionen lang und kurz", () => {
  it("lang: 30 s Lease und 45 s Haltezeit", () => {
    const o = queueE2eOptionen(false);
    expect(o).toMatchObject({ kurz: false, leaseMs: 30000, maxHalteMs: 45000 });
    expect(o.minWarteMs).toBe(55000);
    expect(o.maxWarteMs).toBe(90000);
  });
  it("kurz: 800 ms Lease, 1,6 s Haltezeit und Ziel unter 5 s E2E", () => {
    const o = queueE2eOptionen(true);
    expect(o).toMatchObject({ kurz: true, leaseMs: 800, maxHalteMs: 1600, zielMs: 5000 });
    expect(o.minWarteMs).toBe(1400);
    expect(o.maxWarteMs).toBe(4500);
  });
  it("kurze Wartezeit ist deutlich kleiner als die lange", () => {
    expect(queueE2eOptionen(true).maxWarteMs).toBeLessThan(queueE2eOptionen(false).minWarteMs);
  });
});
