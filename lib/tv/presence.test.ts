import { describe, expect, it } from "vitest";
import { TV_ONLINE_MS, tvOnline } from "./presence";

const NOW = Date.UTC(2026, 11, 22, 18, 0, 0);

describe("TV-Präsenz", () => {
  it("ist ohne Sitzung aus", () => {
    expect(tvOnline(null, NOW)).toBe(false);
    expect(tvOnline(undefined, NOW)).toBe(false);
  });

  it("ist an, solange der letzte Kontakt frisch ist", () => {
    expect(tvOnline(new Date(NOW - TV_ONLINE_MS + 1000), NOW)).toBe(true);
    expect(tvOnline(NOW - TV_ONLINE_MS, NOW)).toBe(false);
    expect(tvOnline(new Date(NOW - 5 * 60 * 1000), NOW)).toBe(false);
  });

  it("akzeptiert Zeitstempel als Zahl oder Datum", () => {
    expect(tvOnline(NOW, NOW)).toBe(true);
    expect(tvOnline(new Date(NOW), NOW)).toBe(true);
    expect(tvOnline(NOW + 60_000, NOW)).toBe(false);
  });
});
