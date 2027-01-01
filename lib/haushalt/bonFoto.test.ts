import { describe, expect, it } from "vitest";
import {
  BON_ARTEN,
  BON_FOTO_MAX_BYTES,
  BON_FOTO_MAX_KANTE,
  bonAlt,
  bonArtDef,
  bonFotoSchluessel,
  pruefeBilddatei,
  zielMasse,
} from "./bonFoto";

describe("W5 Bon/Kühlschrank-Foto", () => {
  it("kennt die beiden Arten mit ruhigem Label und Alternativtext", () => {
    expect(BON_ARTEN.map((art) => art.id)).toEqual(["kassenzettel", "kuehlschrank"]);
    expect(bonArtDef("kassenzettel").label).toBe("Kassenzettel");
    expect(bonArtDef("kuehlschrank").label).toBe("Kühlschrank");
    expect(bonAlt("kassenzettel")).toBe("Foto vom Kassenzettel");
    expect(bonAlt("kuehlschrank")).toBe("Foto vom Kühlschrank");
  });

  it("vergibt getrennte lokale Schlüssel je Art", () => {
    expect(bonFotoSchluessel("kassenzettel")).toBe("bon:kassenzettel");
    expect(bonFotoSchluessel("kuehlschrank")).toBe("bon:kuehlschrank");
  });

  it("prüft Bildtyp, Leere und Größe", () => {
    expect(pruefeBilddatei({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(pruefeBilddatei({ type: "image/heic", size: 1000 })).toBeNull();
    expect(pruefeBilddatei({ type: "text/plain", size: 1000 })).toBe("Das ist kein Bild.");
    expect(pruefeBilddatei({ type: "image/png", size: 0 })).toBe("Die Datei ist leer.");
    expect(pruefeBilddatei({ type: "image/png", size: BON_FOTO_MAX_BYTES + 1 })).toBe("Das Bild ist zu groß.");
  });

  it("verkleinert auf die längste Kante und behält das Verhältnis", () => {
    expect(zielMasse(4000, 3000)).toEqual({ breite: BON_FOTO_MAX_KANTE, hoehe: 960 });
    expect(zielMasse(3000, 4000)).toEqual({ breite: 960, hoehe: BON_FOTO_MAX_KANTE });
    expect(zielMasse(800, 600)).toEqual({ breite: 800, hoehe: 600 });
  });
});
