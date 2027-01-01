import { describe, expect, it } from "vitest";
import {
  URLAUB_GRUND_LABEL,
  abwesenheitAmTag,
  erinnerungErlaubt,
  imUrlaub,
  urlaubGrundLabel,
  urlaubZeilen,
  urlaubZeitraum,
  zeitfensterAktiv,
} from "./urlaub";

const pausen = [
  { personId: "nico", startsOn: "2026-12-20", endsOn: "2026-12-27", kind: "VACATION" },
  { personId: "selina", startsOn: "2026-12-22", endsOn: null, kind: "SICK" },
];

describe("W5 Urlaub/Abwesenheit", () => {
  it("prüft das Zeitfenster inklusive Start und Ende", () => {
    expect(zeitfensterAktiv(pausen[0], "2026-12-20")).toBe(true);
    expect(zeitfensterAktiv(pausen[0], "2026-12-27")).toBe(true);
    expect(zeitfensterAktiv(pausen[0], "2026-12-28")).toBe(false);
    expect(zeitfensterAktiv(pausen[0], "2026-12-19")).toBe(false);
    expect(zeitfensterAktiv(pausen[1], "2030-01-01")).toBe(true);
  });

  it("kennt die abwesende Person am Tag", () => {
    expect(imUrlaub(pausen, "nico", "2026-12-22")).toBe(true);
    expect(imUrlaub(pausen, "nico", "2026-12-28")).toBe(false);
    expect(abwesenheitAmTag(pausen, "selina", "2026-12-22")?.kind).toBe("SICK");
    expect(erinnerungErlaubt(pausen, "nico", "2026-12-22")).toBe(false);
    expect(erinnerungErlaubt(pausen, "lukas", "2026-12-22")).toBe(true);
  });

  it("baut die ruhige TV-Zeile mit Figuren-Personen", () => {
    const zeilen = urlaubZeilen(
      pausen,
      [
        { id: "nico", name: "Nico" },
        { id: "selina", name: "Selina" },
        { id: "lukas", name: "Lukas" },
      ],
      "2026-12-22",
    );
    expect(zeilen).toEqual([
      { id: "nico", name: "Nico", kind: "VACATION", label: "im Urlaub" },
      { id: "selina", name: "Selina", kind: "SICK", label: "krank" },
    ]);
    expect(URLAUB_GRUND_LABEL.VACATION).toBe("im Urlaub");
    expect(urlaubGrundLabel(null)).toBe("unterwegs");
  });

  it("formt den Zeitraum kurz", () => {
    expect(urlaubZeitraum({ startsOn: "2026-12-20", endsOn: "2026-12-27" })).toBe("20.12.–27.12.");
    expect(urlaubZeitraum({ startsOn: "2026-12-20", endsOn: null })).toBe("ab 20.12.");
  });
});
