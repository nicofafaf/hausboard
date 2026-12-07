import { describe, expect, it } from "vitest";
import { JOIN_CODE_MS, istJoinCode, joinCodeFor, joinFenster, joinFensterEnde } from "./join";

const NOW = 1_800_000_000_000;

describe("Beitritts-Code für den Spielabend", () => {
  it("ist sechsstellig und bleibt im selben Fenster gleich", () => {
    const code = joinCodeFor("4321", NOW);
    expect(istJoinCode(code)).toBe(true);
    expect(code).toHaveLength(6);
    expect(joinCodeFor("4321", NOW + 1000)).toBe(code);
    expect(joinCodeFor("4321", joinFensterEnde(NOW) - 1)).toBe(code);
  });

  it("wechselt mit dem Zehn-Minuten-Fenster", () => {
    const now = joinFenster(NOW) * JOIN_CODE_MS;
    const next = now + JOIN_CODE_MS;
    expect(joinFenster(next)).toBe(joinFenster(now) + 1);
    expect(joinCodeFor("4321", next)).not.toBe(joinCodeFor("4321", now));
    expect(joinFensterEnde(now)).toBe(next);
  });

  it("gehört zu genau einem Raum", () => {
    expect(joinCodeFor("4321", NOW)).not.toBe(joinCodeFor("1234", NOW));
  });

  it("akzeptiert nur reine sechsstellige Codes", () => {
    expect(istJoinCode("012345")).toBe(true);
    expect(istJoinCode("12345")).toBe(false);
    expect(istJoinCode("1234567")).toBe(false);
    expect(istJoinCode("12a456")).toBe(false);
  });
});
