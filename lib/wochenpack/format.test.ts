import { describe, expect, it } from "vitest";
import { shortenDishName } from "./format";

describe("Gerichtnamen am TV", () => {
  it("lässt kurze Namen unverändert", () => {
    expect(shortenDishName("Linsensuppe")).toBe("Linsensuppe");
  });

  it("kürzt an der letzten Wortgrenze", () => {
    expect(shortenDishName("Ofen-Lachs auf buntem Blechgemüse", 24)).toBe("Ofen-Lachs auf buntem…");
  });

  it("kürzt ein einzelnes langes Wort notfalls hart", () => {
    expect(shortenDishName("Donaudampfschifffahrtsgesellschaft", 18)).toBe("Donaudampfschifff…");
  });

  it("kürzt auch einzelne Wörter für enge TV-Karten", () => {
    expect(shortenDishName("Putengeschnetzeltes mit Reis", 30, 10)).toBe(
      "Putengesc… mit Reis",
    );
  });
});
