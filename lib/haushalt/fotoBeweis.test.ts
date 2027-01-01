import { describe, expect, it } from "vitest";
import {
  FOTO_BEWEIS_MAX_BYTES,
  FOTO_BEWEIS_MAX_KANTE,
  fotoAlt,
  fotoSchluessel,
  istBildDatei,
  pruefeBilddatei,
  zielMasse,
} from "./fotoBeweis";

describe("Foto-Beweis Regeln", () => {
  it("bildet einen Schlüssel je Aufgabe", () => {
    expect(fotoSchluessel("t-42")).toBe("aufgabe:t-42");
    expect(fotoSchluessel("  t-7 ")).toBe("aufgabe:t-7");
  });

  it("erkennt Bildtypen und lehnt andere ab", () => {
    expect(istBildDatei("image/jpeg")).toBe(true);
    expect(istBildDatei("image/png; charset=x")).toBe(true);
    expect(istBildDatei("application/pdf")).toBe(false);
    expect(istBildDatei(null)).toBe(false);
  });

  it("prüft Dateiart, Größe und leere Dateien", () => {
    expect(pruefeBilddatei({ type: "image/jpeg", size: 1200 })).toBeNull();
    expect(pruefeBilddatei({ type: "text/plain", size: 1200 })).toBe("Das ist kein Bild.");
    expect(pruefeBilddatei({ type: "image/png", size: 0 })).toBe("Die Datei ist leer.");
    expect(pruefeBilddatei({ type: "image/png", size: FOTO_BEWEIS_MAX_BYTES + 1 })).toBe(
      "Das Bild ist zu groß.",
    );
  });

  it("verkleinert nur, was größer als die Maximal-Kante ist", () => {
    expect(zielMasse(640, 480)).toEqual({ breite: 640, hoehe: 480 });
    expect(zielMasse(4000, 3000)).toEqual({ breite: FOTO_BEWEIS_MAX_KANTE, hoehe: 768 });
    expect(zielMasse(1500, 3000)).toEqual({ breite: 512, hoehe: FOTO_BEWEIS_MAX_KANTE });
    expect(zielMasse(0, 0)).toEqual({ breite: 1, hoehe: 1 });
  });

  it("baut einen ruhigen Alternativtext", () => {
    expect(fotoAlt("Bad putzen")).toBe("Foto zur Aufgabe Bad putzen");
    expect(fotoAlt("  ")).toBe("Foto zur Aufgabe");
  });
});
