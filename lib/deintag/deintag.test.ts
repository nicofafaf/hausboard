import { describe, expect, it } from "vitest";
import type { Snapshot } from "../types";
import { buildMuellKarte } from "../muell/karte";
import { deviceRotationForWeek } from "../haushalt/deviceRotation";
import { buildDeinTagView, deviceDutyFor, firstNameOf, isSonntag } from "./tag";
import {
  buildSonntagAusblick,
  nextWeekRange,
  parseSonntagStep,
  sonntagHintText,
  sonntagRitualDay,
} from "./sonntag";

const DAY = "2026-12-22"; // Dienstag, ISO-Woche 52
const SUNDAY = "2026-12-27";

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico Müller", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    { id: "kueche", name: "Küche", floor: "1", floorOrder: 1, type: "SHARED", ownerIds: [], sortOrder: 0 },
    {
      id: "zimmer_nico",
      name: "Zimmer Nico",
      floor: "2",
      floorOrder: 2,
      type: "PRIVATE",
      ownerIds: ["nico"],
      sortOrder: 1,
    },
  ],
  tasks: [
    {
      id: "t-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Küche abwischen",
      details: null,
      points: 3,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 0,
      assigneeId: "nico",
    },
    {
      id: "t-muell",
      areaId: "kueche",
      scope: "SHARED",
      title: "Müll rausbringen",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "once", dueOn: "2026-12-21" },
      dueOn: "2026-12-21",
      ownerIds: [],
      sortOrder: 1,
      assigneeId: "nico",
    },
    {
      id: "t-selina",
      areaId: "kueche",
      scope: "SHARED",
      title: "Selinas Aufgabe",
      details: null,
      points: 4,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 2,
      assigneeId: "selina",
    },
    {
      id: "t-privat",
      areaId: "zimmer_nico",
      scope: "PRIVATE",
      title: "Schreibtisch aufräumen",
      details: null,
      points: 2,
      mandatory: false,
      rhythm: { type: "daily" },
      ownerIds: ["nico"],
      sortOrder: 3,
    },
    {
      id: "t-offen",
      areaId: "kueche",
      scope: "SHARED",
      title: "Gemeinsam ohne Zuständigkeit",
      details: null,
      points: 4,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 4,
    },
    {
      id: "t-fertig",
      areaId: "kueche",
      scope: "SHARED",
      title: "Müll rausgestellt",
      details: null,
      points: 4,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 5,
      assigneeId: "nico",
    },
  ],
  completions: [
    {
      id: "c-fertig",
      taskId: "t-fertig",
      personId: "nico",
      completedOn: DAY,
      weekKey: "2026-W52",
      occurrenceKey: DAY,
      points: 4,
      source: "NORMAL",
      status: "CONFIRMED",
      createdAt: "2026-12-22T09:00:00.000Z",
    },
  ],
  onUseRequests: [],
  ...overrides,
});

const emptyMuell = buildMuellKarte({ appointments: [], cycles: [], dayKey: DAY });

describe("Dein Tag", () => {
  it("nimmt Vornamen, Sonntag und Geräte-Dienst aus den bestehenden Regeln", () => {
    expect(firstNameOf("Nico Müller")).toBe("Nico");
    expect(firstNameOf("Selina")).toBe("Selina");
    expect(isSonntag(SUNDAY)).toBe(true);
    expect(isSonntag(DAY)).toBe(false);
    const rotation = deviceRotationForWeek(DAY);
    expect(deviceDutyFor(rotation, "nico")).toBe("Spülmaschine");
    expect(deviceDutyFor(rotation, "selina")).toBe("Waschmaschine");
    expect(deviceDutyFor(rotation, "lukas")).toBe("frei");
  });

  it("zeigt eigene heute fällige Aufgaben: überfällig zuerst, erledigte getrennt", () => {
    const view = buildDeinTagView({
      snapshot: snapshot(),
      viewer: { personId: "nico", name: "Nico Müller" },
      dayKey: DAY,
      talerBalance: 184,
      muell: emptyMuell,
    });
    expect(view.firstName).toBe("Nico");
    expect(view.talerBalance).toBe(184);
    expect(view.duty).toBe("Spülmaschine");
    expect(view.today.map((task) => task.id)).toEqual(["t-muell", "t-kueche", "t-privat"]);
    expect(view.today[0].overdue).toBe(true);
    expect(view.today.map((task) => task.points)).toEqual([5, 1, 1]);
    expect(view.doneToday.map((task) => task.id)).toEqual(["t-fertig"]);
    expect(view.next?.id).toBe("t-muell");
    expect(view.today.some((task) => task.id === "t-selina" || task.id === "t-offen")).toBe(false);
    expect(view.weekPoints).toBeGreaterThan(0);
    expect(view.sunday).toBe(false);
    expect(view.muellHint).toBe("Keine Termine gepflegt");
  });

  it("zeigt Selina nur ihre eigenen Aufgaben", () => {
    const view = buildDeinTagView({
      snapshot: snapshot(),
      viewer: { personId: "selina", name: "Selina" },
      dayKey: DAY,
      talerBalance: 0,
      muell: emptyMuell,
    });
    expect(view.today.map((task) => task.id)).toEqual(["t-selina"]);
    expect(view.doneToday).toEqual([]);
    expect(view.next?.id).toBe("t-selina");
  });

  it("gibt den Müll-Hinweis aus der gepflegten Karte weiter", () => {
    const muell = buildMuellKarte({
      appointments: [{ kind: "rest", date: "2026-12-23" }],
      cycles: [],
      dayKey: DAY,
    });
    const view = buildDeinTagView({
      snapshot: snapshot(),
      viewer: { personId: "nico", name: "Nico" },
      dayKey: DAY,
      talerBalance: 12,
      muell,
    });
    expect(view.muellHint).toBe("Morgen · Restmüll");
    expect(view.muell.next?.date).toBe("2026-12-23");
  });
});

describe("Sonntagsritual", () => {
  it("liest Schritte nur im gültigen Bereich", () => {
    expect(parseSonntagStep("0")).toBe(0);
    expect(parseSonntagStep("3")).toBe(3);
    expect(parseSonntagStep("4")).toBe(0);
    expect(parseSonntagStep("abc")).toBe(0);
    expect(parseSonntagStep(undefined)).toBe(0);
  });

  it("rechnet die neue Woche ab dem nächsten Montag", () => {
    expect(nextWeekRange(SUNDAY)).toEqual({
      weekKey: "2026-W53",
      weekNumber: 53,
      from: "2026-12-28",
      to: "2027-01-03",
    });
    expect(nextWeekRange(DAY).from).toBe("2026-12-28");
  });

  it("baut den Ausblick aus Geräte-Rotation und Müll der neuen Woche", () => {
    const ausblick = buildSonntagAusblick({
      dayKey: SUNDAY,
      appointments: [{ kind: "rest", date: "2026-12-29" }],
      cycles: [{ kind: "gelb", rhythm: "every_2_weeks", startOn: "2026-12-30" }],
    });
    expect(ausblick.weekKey).toBe("2026-W53");
    expect(ausblick.rotation.entries.map((entry) => `${entry.dutyName}:${entry.personName}`)).toEqual([
      "Spülmaschine:Selina",
      "Waschmaschine:Lukas",
    ]);
    expect(ausblick.rotation.free.personName).toBe("Nico");
    expect(ausblick.waste.map((entry) => entry.date)).toEqual(["2026-12-29", "2026-12-30"]);
    expect(ausblick.waste[0].kinds[0].label).toBe("Restmüll");
  });

  it("zeigt den Sonntags-Hinweis nur am Sonntag", () => {
    expect(sonntagHintText(SUNDAY)).toContain("Sonntagsritual");
    expect(sonntagHintText(DAY)).toBeNull();
  });
});

describe("Sonntagsritual schließt am Sonntag die laufende Woche ab", () => {
  it("nimmt am Sonntag den Montag danach, sonst den Tag selbst", () => {
    // Sonntag 27.12.2026: der Montag danach macht KW 52 zur Vorwoche.
    expect(sonntagRitualDay("2026-12-27")).toBe("2026-12-28");
    // Unter der Woche bleibt die abgelaufene Kalenderwoche gemeint.
    expect(sonntagRitualDay("2026-12-22")).toBe("2026-12-22");
    expect(sonntagRitualDay("2026-12-28")).toBe("2026-12-28");
  });
});
