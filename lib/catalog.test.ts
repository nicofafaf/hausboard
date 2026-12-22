import { describe, expect, it } from "vitest";
import catalogJson from "../data/tasks.json";
import type { Catalog } from "./catalog";
import { PRIVATE_TASK_OWNER_OVERRIDES } from "./catalog";

const catalog = catalogJson as unknown as Catalog;

const KNOWN_RHYTHMS = new Set([
  "daily",
  "weekly",
  "weekly_rotation",
  "every_2_weeks",
  "every_4_weeks",
  "every_2_3_weeks",
  "every_3_months",
  "semiannual",
  "yearly",
  "seasonal",
  "on_use",
]);

describe("Aufgabenkatalog", () => {
  it("enthält den vollständigen Haushalt", () => {
    expect(catalog.people.map((person) => person.id)).toEqual(["nico", "selina", "lukas"]);
    expect(catalog.people.find((person) => person.id === "nico")?.role).toBe("admin");
    expect(catalog.areas).toHaveLength(16);
    expect(catalog.tasks).toHaveLength(44);
  });

  it("nutzt nur bekannte Rhythmen", () => {
    for (const task of catalog.tasks) {
      expect(KNOWN_RHYTHMS.has(task.rhythm.type), task.id).toBe(true);
    }
  });

  it("verweist auf existierende Bereiche und Personen", () => {
    const areaIds = new Set(catalog.areas.map((area) => area.id));
    const personIds = new Set(catalog.people.map((person) => person.id));

    for (const task of catalog.tasks) {
      expect(areaIds.has(task.area), task.id).toBe(true);
    }
    for (const area of catalog.areas) {
      for (const owner of area.owner ?? []) {
        expect(personIds.has(owner), area.id).toBe(true);
      }
    }
  });

  it("gibt privaten Bereichen Besitzer und gemeinsamen keine", () => {
    for (const area of catalog.areas) {
      if (area.type === "private") {
        expect(area.owner?.length ?? 0, area.id).toBeGreaterThan(0);
      } else {
        expect(area.owner, area.id).toBeUndefined();
      }
    }
  });

  it("ordnet die beiden privaten Flur-Aufgaben Selina und Nico zu", () => {
    for (const [taskId, owners] of Object.entries(PRIVATE_TASK_OWNER_OVERRIDES)) {
      const task = catalog.tasks.find((item) => item.id === taskId);
      expect(task, taskId).toBeDefined();
      expect(task?.scope).toBe("private");
      expect(task?.area).toBe("flur");
      expect(owners).toEqual(["selina", "nico"]);
    }
  });

  it("gibt täglichen Aufgaben 1 Punkt und privaten 2 Punkte", () => {
    for (const task of catalog.tasks) {
      if (task.rhythm.type === "daily") {
        expect(task.points, task.id).toBe(1);
      } else if (task.scope === "private") {
        expect(task.points, task.id).toBe(2);
      }
    }
  });

  it("gibt gemeinsamen Wochenaufgaben Punkte", () => {
    const weekly = catalog.tasks.filter(
      (task) => task.scope === "shared" && task.rhythm.type === "weekly_rotation",
    );
    expect(weekly).toHaveLength(9);
    for (const task of weekly) expect(task.points, task.id).toBeGreaterThan(0);
  });
});
