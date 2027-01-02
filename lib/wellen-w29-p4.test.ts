import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { wrapperLaufUrteil } from "../scripts/lib/burner-start.mjs";

describe("W29 P4: Wrapper wiederholt gueltige rote Laeufe", () => {
  it("wertet einen gueltigen gruenen Lauf als Erfolg", () => {
    const u = wrapperLaufUrteil({ verwerfen: { verworfen: false }, rot: 0, ergebnisse: [] }, { status: 0 });
    expect(u).toEqual({ abgebrochen: false, verworfen: false, gueltig: true, erfolg: true, roteGruende: [] });
  });
  it("speichert rote Gruende bei gueltigem rotem Lauf und wiederholt", () => {
    const u = wrapperLaufUrteil(
      {
        verwerfen: { verworfen: false },
        rot: 1,
        ergebnisse: [
          { name: "w8-p1", ok: false, grund: "Exit 1", tail: "a\nb\nc\nd\ne\nf\ng\nREST" },
          { name: "w6", ok: true },
        ],
      },
      { status: 1 },
    );
    expect(u.gueltig).toBe(true);
    expect(u.erfolg).toBe(false);
    expect(u.roteGruende).toEqual([{ name: "w8-p1", grund: "Exit 1", tail: "c\nd\ne\nf\ng\nREST" }]);
  });
  it("verwirft und bricht nicht als Erfolg ab", () => {
    const v = wrapperLaufUrteil({ verwerfen: { verworfen: true }, rot: 0, ergebnisse: [] }, { status: 2 });
    expect(v.verworfen).toBe(true);
    expect(v.gueltig).toBe(false);
    expect(v.erfolg).toBe(false);
    const a = wrapperLaufUrteil(null, { abgebrochen: true });
    expect(a.abgebrochen).toBe(true);
    expect(a.erfolg).toBe(false);
  });
});
