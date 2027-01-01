import { describe, expect, it } from "vitest";
import { FOTO_MAX_ANZAHL, FOTO_MAX_ZEICHEN, fotoFuerPerson, istGueltigeFotoDatenUrl, waehleFotos } from "./diashowFotos";

const BILD = `data:image/png;base64,${"A".repeat(64)}`;

describe("W6 P9 Fotos in der TV-Diashow", () => {
  it("prüft Daten-URLs: nur data:image, nicht leer, nicht zu groß", () => {
    expect(istGueltigeFotoDatenUrl(BILD)).toBe(true);
    expect(istGueltigeFotoDatenUrl(BILD.replace("image/png", "image/jpeg"))).toBe(true);
    expect(istGueltigeFotoDatenUrl("")).toBe(false);
    expect(istGueltigeFotoDatenUrl("https://example.com/a.png")).toBe(false);
    expect(istGueltigeFotoDatenUrl("javascript:alert(1)")).toBe(false);
    expect(istGueltigeFotoDatenUrl(`data:image/png;base64,${"A".repeat(FOTO_MAX_ZEICHEN)}`)).toBe(false);
    expect(istGueltigeFotoDatenUrl(null)).toBe(false);
  });

  it("nimmt höchstens ein Foto je Person, auch bei doppelten Einträgen", () => {
    const fotos = waehleFotos([
      { id: "nico", name: "Nico", photo: BILD },
      { id: "nico", name: "Nico", photo: BILD.replace("A", "B") },
      { id: "selina", name: "Selina", photo: null },
    ]);
    expect(fotos).toHaveLength(1);
    expect(fotos[0]?.id).toBe("nico");
    expect(fotos[0]?.name).toBe("Nico");
  });

  it("lässt Personen ohne oder mit ungültigem Foto weg", () => {
    const fotos = waehleFotos([
      { id: "a", name: "A", photo: null },
      { id: "b", name: "B", photo: "" },
      { id: "c", name: "C", photo: "https://example.com/c.png" },
      { id: "d", name: "D", photo: BILD },
    ]);
    expect(fotos.map((f) => f.id)).toEqual(["d"]);
  });

  it("begrenzt die Zahl der Fotos für die ruhige TV-Reihe", () => {
    const viele = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}`, photo: BILD }));
    expect(waehleFotos(viele)).toHaveLength(FOTO_MAX_ANZAHL);
    expect(waehleFotos(viele, 2)).toHaveLength(2);
    expect(waehleFotos(viele, 0)).toHaveLength(0);
  });

  it("liefert für eine Person genau ein Foto oder null", () => {
    expect(fotoFuerPerson({ id: "nico", name: "Nico", photo: BILD })?.id).toBe("nico");
    expect(fotoFuerPerson({ id: "nico", name: "Nico", photo: null })).toBeNull();
    expect(fotoFuerPerson(null)).toBeNull();
  });
});
