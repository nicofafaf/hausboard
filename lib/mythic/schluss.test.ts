import { describe, expect, it } from "vitest";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "../haushalt/board";
import {
  MYTHIC_KEY_REASON,
  MYTHIC_RESIDENT_COUNT,
  WEEK_TROPHY_STATUS,
  evaluateWeekShare,
  previousWeek,
} from "./schluss";

function person(id: string, name: string, role = "ADMIN"): PersonRecord {
  return { id, name, role, rotationOrder: 0, active: true };
}

function completion(personId: string, points: number, completedOn: string, status = "CONFIRMED"): CompletionRecord {
  return {
    id: `${personId}-${completedOn}-${points}`,
    taskId: "t1",
    personId,
    completedOn,
    weekKey: "2026-W51",
    occurrenceKey: `occ-${personId}-${completedOn}-${points}`,
    points,
    source: "NORMAL",
    status,
    createdAt: `${completedOn}T10:00:00.000Z`,
  };
}

const PEOPLE = [person("nico", "Nico"), person("selina", "Selina"), person("lukas", "Lukas")];

describe("Mythic-Schlüssel: Bedingung aus echten Daten", () => {
  it("bestimmt die abgeschlossene Vorwoche korrekt", () => {
    // 22.12.2026 ist ein Dienstag; die Vorwoche ist Mo 14.12. bis So 20.12.2026.
    expect(previousWeek("2026-12-22")).toEqual({
      weekKey: "2026-W51",
      from: "2026-12-14",
      to: "2026-12-20",
    });
  });

  it("gibt den Schlüssel, wenn alle drei Bewohner ihren Anteil geschafft haben", () => {
    const completions = [
      completion("nico", 10, "2026-12-15"),
      completion("selina", 10, "2026-12-16"),
      completion("lukas", 10, "2026-12-17"),
    ];
    const status = evaluateWeekShare({
      people: PEOPLE,
      completions,
      tasks: [] as TaskView[],
      dayKey: "2026-12-20",
    });
    expect(MYTHIC_RESIDENT_COUNT).toBe(3);
    expect(status.state).toBe("erfuellt");
    expect(status.granted).toBe(true);
    expect(status.residents).toHaveLength(3);
    expect(status.residents.every((row) => row.fulfilled)).toBe(true);
    expect(status.missing).toEqual([]);
    expect(status.weekKey).toBe("2026-W51");
  });

  it("gibt keinen Schlüssel, wenn ein Bewohner seinen Anteil nicht schafft", () => {
    const completions = [
      completion("nico", 12, "2026-12-15"),
      completion("selina", 12, "2026-12-16"),
      completion("lukas", 2, "2026-12-17"),
    ];
    const status = evaluateWeekShare({
      people: PEOPLE,
      completions,
      tasks: [] as TaskView[],
      dayKey: "2026-12-20",
    });
    expect(status.state).toBe("nicht_erfuellt");
    expect(status.granted).toBe(false);
    expect(status.residents.find((row) => row.personId === "lukas")?.fulfilled).toBe(false);
  });

  it("zählt nur bestätigte Erledigungen der Woche und keine offenen Meldungen", () => {
    const completions = [
      completion("nico", 10, "2026-12-15"),
      completion("selina", 10, "2026-12-16"),
      completion("lukas", 10, "2026-12-17", "PENDING"),
    ];
    const status = evaluateWeekShare({
      people: PEOPLE,
      completions,
      tasks: [] as TaskView[],
      dayKey: "2026-12-20",
    });
    expect(status.granted).toBe(false);
    expect(status.residents.find((row) => row.personId === "lukas")?.points).toBe(0);
  });

  it("zeigt die Bedingung als offen, wenn Bewohnerdaten fehlen oder nichts erledigt ist", () => {
    const tooFew = evaluateWeekShare({
      people: PEOPLE.slice(0, 2),
      completions: [completion("nico", 10, "2026-12-15")],
      tasks: [] as TaskView[],
      dayKey: "2026-12-20",
    });
    expect(tooFew.state).toBe("offen");
    expect(tooFew.granted).toBe(false);
    expect(tooFew.sentence).toContain("Offen");
    expect(tooFew.missing.join(" ")).toContain("Bewohnerdaten");

    const empty = evaluateWeekShare({
      people: PEOPLE,
      completions: [],
      tasks: [] as TaskView[],
      dayKey: "2026-12-20",
    });
    expect(empty.state).toBe("offen");
    expect(empty.granted).toBe(false);
    expect(empty.sentence).toContain("Offen");
  });

  it("hält den Wochenpokal offen, solange keine Quelle da ist, und erfindet nichts", () => {
    expect(WEEK_TROPHY_STATUS.state).toBe("offen");
    expect(WEEK_TROPHY_STATUS.sentence).toContain("Wochenpokal");
    expect(MYTHIC_KEY_REASON.weekShare).toBe("woche_anteil");
    expect(MYTHIC_KEY_REASON.weekTrophy).toBe("wochenpokal");
  });
});
