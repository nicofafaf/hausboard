import { describe, expect, it } from "vitest";

// W20 P4: Normalisierung wiederholt.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { normalisiereJson } from "../scripts/lib/nacht-normalisierung.mjs";

describe("W20 P4: wiederholt-Markierung normalisieren", () => {
  it("ignoriert wechselnde Wiederholungsmarkierungen in seiten", () => {
    const a = { seiten: [{ route: "/x", art: "tv", wiederholt: false }] };
    const b = { seiten: [{ route: "/x", art: "tv", wiederholt: true }] };
    expect(normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", a)).toEqual(
      normalisiereJson("screenshots/w10/w10-p1-seitenzeiten.json", b),
    );
  });
});

