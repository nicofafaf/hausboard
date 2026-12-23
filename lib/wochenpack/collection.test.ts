import { describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({ prisma: {} }));

import { COLLECTION_PAGE_SIZE, TV_COLLECTION_PAGE_SIZE } from "./collection";

describe("Sammlung am TV: 4 × 2 Raster", () => {
  it("zeigt acht große Karten je Seite", () => {
    expect(TV_COLLECTION_PAGE_SIZE).toBe(8);
    expect(COLLECTION_PAGE_SIZE).toBe(36);
  });

  it("ergibt für 2742 Gerichte 343 Seiten und eine letzte Seite mit 6 Karten", () => {
    expect(Math.ceil(2742 / TV_COLLECTION_PAGE_SIZE)).toBe(343);
    expect(2742 % TV_COLLECTION_PAGE_SIZE).toBe(6);
  });
});
