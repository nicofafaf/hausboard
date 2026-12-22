import { describe, expect, it } from "vitest";
import { mayManageArea, mayManageTask, parseAreaForm, parseTaskForm, slugify } from "./taskInput";

const areas = [
  { id: "kueche", type: "SHARED" },
  { id: "zimmer", type: "PRIVATE" },
];
const people = ["nico", "selina", "lukas"];

const base = {
  areaId: "kueche",
  title: "Flurlampe prüfen",
  details: "",
  scope: "SHARED",
  rhythm: "weekly",
  points: "10",
  dueOn: "",
  ownerIds: [] as string[],
};

describe("Aufgabenformular", () => {
  it("nimmt eine gültige gemeinsame Aufgabe an", () => {
    const result = parseTaskForm(base, areas, people);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.title).toBe("Flurlampe prüfen");
      expect(result.value.points).toBe(10);
      expect(result.value.rhythm).toEqual({ type: "weekly" });
      expect(result.value.ownerIds).toEqual([]);
    }
  });

  it("verlangt für private Aufgaben eine Person", () => {
    const result = parseTaskForm(
      { ...base, scope: "PRIVATE", ownerIds: [] },
      areas,
      people,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("zugeordnete Person");
  });

  it("erlaubt private Aufgaben im gemeinsamen Bereich mit Besitzer", () => {
    const result = parseTaskForm(
      { ...base, scope: "PRIVATE", ownerIds: ["nico", "fremd"] },
      areas,
      people,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.ownerIds).toEqual(["nico"]);
  });

  it("erzwingt private Aufgaben in privaten Bereichen", () => {
    const result = parseTaskForm({ ...base, areaId: "zimmer" }, areas, people);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("privaten Bereich");
  });

  it("verlangt für einmalige Aufgaben ein gültiges Datum", () => {
    expect(parseTaskForm({ ...base, rhythm: "once" }, areas, people).ok).toBe(false);
    const result = parseTaskForm(
      { ...base, rhythm: "once", dueOn: "2026-12-24" },
      areas,
      people,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.rhythm).toEqual({ type: "once", dueOn: "2026-12-24" });
  });

  it("setzt Punkte nach Regel: täglich 1, privat 2", () => {
    const daily = parseTaskForm({ ...base, rhythm: "daily", points: "25" }, areas, people);
    expect(daily.ok && daily.value.points).toBe(1);
    const privat = parseTaskForm(
      { ...base, scope: "PRIVATE", ownerIds: ["selina"], points: "25" },
      areas,
      people,
    );
    expect(privat.ok && privat.value.points).toBe(2);
    const shared = parseTaskForm({ ...base, points: "3" }, areas, people);
    expect(shared.ok && shared.value.points).toBe(3);
    expect(privat.ok && shared.ok && privat.value.points < shared.value.points).toBe(true);
  });

  it("weist unbekannte Bereiche, Rhythmen und Punkte ab", () => {
    expect(parseTaskForm({ ...base, areaId: "garten" }, areas, people).ok).toBe(false);
    expect(parseTaskForm({ ...base, rhythm: "stündlich" }, areas, people).ok).toBe(false);
    expect(parseTaskForm({ ...base, points: "101" }, areas, people).ok).toBe(false);
    expect(parseTaskForm({ ...base, title: " " }, areas, people).ok).toBe(false);
  });
});

describe("Bereichsformular", () => {
  it("nimmt einen gemeinsamen Bereich an", () => {
    const result = parseAreaForm(
      { name: "Keller", floor: "UG", type: "SHARED", ownerIds: [] },
      people,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.floor).toBe("UG");
      expect(result.value.floorOrder).toBe(1);
      expect(result.value.ownerIds).toEqual([]);
    }
  });

  it("verlangt bei privaten Bereichen Besitzer", () => {
    const result = parseAreaForm(
      { name: "Zimmer", floor: "oben", type: "PRIVATE", ownerIds: [] },
      people,
    );
    expect(result.ok).toBe(false);
  });

  it("weist unbekannte Stockwerke ab", () => {
    const result = parseAreaForm(
      { name: "Dach", floor: "dach", type: "SHARED", ownerIds: [] },
      people,
    );
    expect(result.ok).toBe(false);
  });
});

describe("Pflegerechte", () => {
  const family = { role: "FAMILY", personId: "selina" };
  const admin = { role: "ADMIN", personId: "nico" };

  it("Aufgaben pflegt nur ein Bewohner (ADMIN), nie ein Gast", () => {
    const own = { scope: "PRIVATE", ownerIds: ["selina"] };
    const foreign = { scope: "PRIVATE", ownerIds: ["lukas"] };
    expect(mayManageTask(family, own)).toBe(false);
    expect(mayManageTask(family, foreign)).toBe(false);
    expect(mayManageTask(family, { scope: "SHARED", ownerIds: [] })).toBe(false);
    expect(mayManageTask(admin, foreign)).toBe(true);
    expect(mayManageTask(admin, { scope: "SHARED", ownerIds: [] })).toBe(true);
  });

  it("gilt genauso für Bereiche", () => {
    expect(mayManageArea(family, { type: "PRIVATE", ownerIds: ["lukas"] })).toBe(false);
    expect(mayManageArea(family, { type: "SHARED", ownerIds: [] })).toBe(false);
    expect(mayManageArea(admin, { type: "PRIVATE", ownerIds: ["lukas"] })).toBe(true);
    expect(mayManageArea(admin, { type: "SHARED", ownerIds: [] })).toBe(true);
  });
});

describe("IDs", () => {
  it("macht aus Titeln lesbare IDs", () => {
    expect(slugify("Flurlampe prüfen")).toBe("flurlampe-pruefen");
    expect(slugify("Gäste-WC & Flur")).toBe("gaeste-wc-flur");
    expect(slugify("...")).toBe("eintrag");
  });
});
