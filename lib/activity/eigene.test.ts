import { describe, expect, it } from "vitest";
import {
  eigeneAlsActivityTerms,
  EIGENE_FEHLER_TEXT,
  mischeEigeneBegriffe,
  pruefeEigenenBegriff,
  saubereEingabe,
} from "./eigene";
import type { ActivityTerm } from "./pool";

describe("W5 Eigene Activity-Begriffe", () => {
  it("prüft Länge und Zeichen", () => {
    expect(pruefeEigenenBegriff("", [], [])).toMatchObject({ ok: false, code: "leer" });
    expect(pruefeEigenenBegriff("A", [], [])).toMatchObject({ ok: false, code: "zu_kurz" });
    expect(pruefeEigenenBegriff("x".repeat(41), [], [])).toMatchObject({ ok: false, code: "zu_lang" });
    expect(pruefeEigenenBegriff("Kaffee!", [], [])).toMatchObject({ ok: false, code: "zeichen" });
    expect(pruefeEigenenBegriff("Kaffee ☕", [], [])).toMatchObject({ ok: false, code: "zeichen" });
    expect(pruefeEigenenBegriff("A", [], []).ok === false && EIGENE_FEHLER_TEXT.zu_kurz.length > 0).toBe(true);
  });

  it("säubert Ränder und Mehrfach-Leerzeichen", () => {
    expect(saubereEingabe("  Große   Pause  ")).toBe("Große Pause");
    const ok = pruefeEigenenBegriff("  Große   Pause ", [], []);
    expect(ok).toMatchObject({ ok: true, wert: "Große Pause", normal: "große pause" });
  });

  it("weist Dopplungen gegen Bibliothek und eigene Begriffe ab (Groß/klein egal)", () => {
    expect(pruefeEigenenBegriff("Küche", [], ["Küche", "Besen"])).toMatchObject({ ok: false, code: "dopplung" });
    expect(pruefeEigenenBegriff("  kaffee ", [], ["Kaffee"])).toMatchObject({ ok: false, code: "dopplung" });
    expect(pruefeEigenenBegriff("Hausputz", [], ["Kaffee"])).toMatchObject({ ok: true });
  });

  it("macht aus eigenen Wörtern Activity-Begriffe mit Präfix und reiht die Kategorien um", () => {
    const basis: ActivityTerm[] = [
      { id: "a", term: "Küche", category: "zeichnen", difficulty: "leicht" },
    ];
    const eigene = eigeneAlsActivityTerms(
      [
        { id: "1", begriff: "Küche", stufe: 3 },
        { id: "2", begriff: "Hausputz", stufe: 4 },
        { id: "3", begriff: "Wochenmarkt", stufe: 3 },
        { id: "4", begriff: "Kaffeepause", stufe: 3 },
      ],
      basis,
    );
    expect(eigene.map((e) => e.id)).toEqual(["eigen:2", "eigen:3", "eigen:4"]);
    expect(eigene.map((e) => e.category)).toEqual(["zeichnen", "pantomime", "beschreiben"]);
    expect(eigene[0]).toMatchObject({ term: "Hausputz", difficulty: "leicht", thema: "eigene", stufe: 4 });
  });

  it("mischt eigene Begriffe ohne Dopplung zur Basis", () => {
    const basis: ActivityTerm[] = [
      { id: "a", term: "Küche", category: "zeichnen", difficulty: "leicht" },
    ];
    const gemischt = mischeEigeneBegriffe(basis, [
      { id: "1", begriff: "Küche" },
      { id: "2", begriff: "Hausputz" },
    ]);
    expect(gemischt.map((e) => e.term)).toEqual(["Küche", "Hausputz"]);
    expect(mischeEigeneBegriffe(basis, gemischt.map((e, i) => ({ id: String(i), begriff: e.term })))).toHaveLength(2);
  });
});
