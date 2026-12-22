import { describe, expect, it } from "vitest";
import {
  HAUS3D_DEVICES,
  HAUS3D_FLOORS,
  buildHaus3dView,
  deviceStatusLine,
  deviceStatusShort,
  placeholderAssets,
  roomMetaShort,
  visibleRoomTasks,
} from "./model";
import { HOUSE_FLOORS } from "../haushalt/house";
import type { AreaRecord, CompletionRecord, Snapshot, TaskRecord } from "../types";

const DAY = "2026-05-13"; // Mittwoch, KW 20

const area = (overrides: Partial<AreaRecord> & Pick<AreaRecord, "id">): AreaRecord => ({
  name: overrides.id,
  floor: "1",
  floorOrder: 1,
  type: "SHARED",
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const task = (overrides: Partial<TaskRecord> & Pick<TaskRecord, "id" | "areaId">): TaskRecord => ({
  scope: "SHARED",
  title: overrides.id,
  details: null,
  points: 1,
  mandatory: true,
  rhythm: { type: "daily" },
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const completion = (
  taskId: string,
  personId: string,
  completedOn: string,
  points: number,
  status?: string,
  occurrenceKey: string = completedOn,
): CompletionRecord => ({
  id: `${taskId}-${completedOn}`,
  taskId,
  personId,
  completedOn,
  weekKey: "2026-W20",
  occurrenceKey,
  points,
  source: "NORMAL",
  ...(status ? { status } : {}),
  createdAt: `${completedOn}T09:00:00.000Z`,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    area({ id: "kueche", name: "Küche" }),
    area({ id: "wohnzimmer", name: "Wohnzimmer" }),
    area({ id: "garten", name: "Terrasse / Garten" }),
    area({
      id: "bad_sn",
      name: "Bad Selina & Nico",
      floor: "2",
      type: "PRIVATE",
      ownerIds: ["nico", "selina"],
    }),
    area({ id: "waschkueche", name: "Waschküche", floor: "0", floorOrder: 0 }),
    area({ id: "bad_ug", name: "Bad UG", floor: "0", floorOrder: 0 }),
  ],
  tasks: [
    task({ id: "k-daily", areaId: "kueche", points: 3 }),
    task({ id: "k-weekly", areaId: "kueche", rhythm: { type: "weekly_rotation" }, points: 7 }),
    task({ id: "k-pending", areaId: "kueche", title: "wartet", points: 5 }),
    task({ id: "w-done", areaId: "wohnzimmer", points: 4 }),
    task({ id: "w-open", areaId: "wohnzimmer", points: 2, rhythm: { type: "weekly" } }),
    task({ id: "g-open", areaId: "garten", points: 1, rhythm: { type: "weekly" } }),
    task({
      id: "p-bad",
      areaId: "bad_sn",
      scope: "PRIVATE",
      ownerIds: ["nico", "selina"],
      points: 2,
    }),
  ],
  completions: [
    completion("k-weekly", "selina", "2026-05-12", 7, "CONFIRMED", "2026-W20"),
    completion("k-pending", "nico", "2026-05-13", 5, "PENDING"),
    completion("k-daily", "nico", "2026-05-04", 3, "CONFIRMED"), // Vorwoche
    completion("w-done", "nico", "2026-05-13", 4, "AUTO"),
    completion("p-bad", "nico", "2026-05-12", 2, "CONFIRMED"),
  ],
  onUseRequests: [],
  ...overrides,
});

describe("Haus 3D: Ebenen, Räume und Geräte", () => {
  it("kennt die vier Ebenen in fester Folge UG, EG, 1. OG, DG", () => {
    expect(HAUS3D_FLOORS.map((floor) => floor.label)).toEqual(["UG", "EG", "1. OG", "DG"]);
    expect(HAUS3D_FLOORS.map((floor) => floor.floor)).toEqual(["0", "1", "2", "3"]);
  });

  it("ordnet jedes Gerät einem Raum und einer Ebene zu", () => {
    const roomIds = new Set(HAUS3D_FLOORS.flatMap((floor) => floor.roomIds));
    expect(HAUS3D_DEVICES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(HAUS3D_DEVICES.map((device) => device.placeholderId)).size).toBe(
      HAUS3D_DEVICES.length,
    );
    for (const device of HAUS3D_DEVICES) {
      const floor = HAUS3D_FLOORS.find((entry) => entry.floor === device.floor);
      expect(floor, device.id).toBeTruthy();
      expect(roomIds.has(device.areaId), device.id).toBe(true);
      expect(device.placeholderId).toMatch(/^dev\./);
      expect(device.sourcePath).toBe(`public/3d/haus/geraete/${device.id}.glb`);
    }
    const areaFloor = new Map(
      HOUSE_FLOORS.flatMap((floor) => floor.rooms.map((room) => [room.areaId, floor.floor] as const)),
    );
    for (const device of HAUS3D_DEVICES) {
      expect(areaFloor.get(device.areaId), device.id).toBe(device.floor);
    }
    // Wichtige Geräte sind vorhanden.
    expect(HAUS3D_DEVICES.map((device) => device.type).sort()).toEqual(
      ["bad", "bad", "bad", "herd", "kuehlschrank", "spuelmaschine", "terrasse", "tv", "waschmaschine"].sort(),
    );
  });

  it("gibt jedem Raum und Gerät eine feste Kennung mit Quellpfad", () => {
    const assets = placeholderAssets();
    expect(new Set(assets.map((asset) => asset.kennung)).size).toBe(assets.length);
    const rooms = assets.filter((asset) => asset.kennung.startsWith("room."));
    expect(rooms).toHaveLength(HOUSE_FLOORS.reduce((sum, floor) => sum + floor.rooms.length, 0));
    for (const asset of assets) {
      expect(asset.raum.length, asset.kennung).toBeGreaterThan(0);
      expect(asset.typ.length, asset.kennung).toBeGreaterThan(0);
      expect(asset.quellpfad.startsWith("public/3d/haus/"), asset.kennung).toBe(true);
    }
  });

  it("zeigt alle vier Ebenen mit Räumen aus dem Snapshot", () => {
    const view = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: false });
    expect(view.floors.map((floor) => floor.label)).toEqual(["UG", "EG", "1. OG", "DG"]);
    const eg = view.floors.find((floor) => floor.floor === "1");
    expect(eg?.rooms.map((room) => room.areaId)).toEqual(
      expect.arrayContaining(["kueche", "wohnzimmer", "garten"]),
    );
    const bad = view.floors.flatMap((floor) => floor.rooms).find((room) => room.areaId === "bad_sn");
    expect(bad?.private).toBe(true);
    expect(bad?.tasksVisible).toBe(true);
  });
});

describe("Haus 3D: Zustände aus der Datenbank", () => {
  it("zeigt offene Aufgaben und Wochenpunkte je Raum", () => {
    const view = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: false });
    const rooms = view.floors.flatMap((floor) => floor.rooms);
    const kueche = rooms.find((room) => room.areaId === "kueche")!;
    // k-daily offen; k-weekly erledigt; k-pending wartet auf Bestätigung.
    expect(kueche.openCount).toBe(1);
    expect(kueche.openTasks.map((entry) => entry.id)).toEqual(["k-daily"]);
    // 7 bestätigte Punkte diese Woche; PENDING und Vorwoche zählen nicht.
    expect(kueche.weekPoints).toBe(7);
    // Tägliche Aufgaben geben einen festen Punkt (awardedPoints), nicht die gespeicherten 3.
    expect(kueche.openPoints).toBe(1);
    expect(kueche.openTasks[0].points).toBe(1);

    const wohnzimmer = rooms.find((room) => room.areaId === "wohnzimmer")!;
    expect(wohnzimmer.openCount).toBe(1);
    expect(wohnzimmer.openPoints).toBe(2);
    expect(wohnzimmer.weekPoints).toBe(4);

    const garten = rooms.find((room) => room.areaId === "garten")!;
    expect(garten.openCount).toBe(1);
    expect(garten.weekPoints).toBe(0);
  });

  it("versteckt private Zahlen vor fremden Blicken, auch am TV", () => {
    const view = buildHaus3dView(snapshot(), { viewerId: "", tvOn: false });
    const rooms = view.floors.flatMap((floor) => floor.rooms);
    const bad = rooms.find((room) => room.areaId === "bad_sn")!;
    expect(bad.private).toBe(true);
    expect(bad.tasksVisible).toBe(false);
    expect(bad.openCount).toBeNull();
    expect(bad.weekPoints).toBeNull();
    expect(bad.openTasks).toEqual([]);

    const device = view.floors
      .flatMap((floor) => floor.devices)
      .find((entry) => entry.type === "bad" && entry.areaId === "bad_sn")!;
    expect(device.status.kind).toBe("room");
    if (device.status.kind === "room") {
      expect(device.status.tasksVisible).toBe(false);
      expect(device.status.openCount).toBeNull();
      expect(device.status.weekPoints).toBeNull();
    }
    expect(deviceStatusLine(device)).toBe("privat");
  });

  it("zeigt die Rotation für Spülmaschine und Waschmaschine (3 Wochen)", () => {
    const view = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: false });
    // KW 20: (20 - 1) % 3 = 1 → Selina; KW 21: 20 % 3 = 2 → Lukas.
    for (const type of ["spuelmaschine", "waschmaschine"] as const) {
      const device = view.floors.flatMap((floor) => floor.devices).find((entry) => entry.type === type)!;
      expect(device.status.kind).toBe("rotation");
      if (device.status.kind === "rotation") {
        expect(device.status.personName).toBe("Selina");
        expect(device.status.nextName).toBe("Lukas");
      }
      expect(deviceStatusLine(device)).toContain("Selina");
      expect(deviceStatusLine(device)).toContain("Lukas");
    }
  });

  it("überspringt pausierte Personen in der Rotation wie die App", () => {
    const view = buildHaus3dView(
      snapshot({ pauses: [{ id: "p1", personId: "selina", startsOn: "2026-05-11", endsOn: "2026-05-17" }] }),
      { viewerId: "nico", tvOn: false },
    );
    const spuel = view.floors.flatMap((floor) => floor.devices).find((entry) => entry.type === "spuelmaschine")!;
    if (spuel.status.kind === "rotation") {
      expect(spuel.status.personName).toBe("Lukas");
      // Nächste Woche ist Lukas regulär dran; Selinas Pause endet am Sonntag.
      expect(spuel.status.nextName).toBe("Lukas");
    }
  });

  it("übernimmt den TV-Status unverändert", () => {
    const on = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: true });
    const tvOn = on.floors.flatMap((floor) => floor.devices).find((entry) => entry.type === "tv")!;
    expect(tvOn.status).toEqual({ kind: "tv", on: true });
    expect(deviceStatusLine(tvOn)).toBe("läuft");

    const off = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: false });
    const tvOff = off.floors.flatMap((floor) => floor.devices).find((entry) => entry.type === "tv")!;
    expect(tvOff.status).toEqual({ kind: "tv", on: false });
    expect(deviceStatusLine(tvOff)).toBe("aus");
  });

  it("wiederholt den Raumnamen nicht als Aufgabentitel", () => {
    const room = {
      name: "Gästezimmer",
      short: "Gästezimmer",
      openTasks: [
        { id: "g-gaestezimmer", title: "Gästezimmer", points: 3, overdue: false },
        { id: "o-gaestezimmer-bett", title: "Gästezimmer: Bettwäsche nach Benutzung wechseln", points: 3, overdue: false },
      ],
    };
    expect(visibleRoomTasks(room).map((task) => task.id)).toEqual(["o-gaestezimmer-bett"]);
    expect(visibleRoomTasks({ ...room, name: "Küche", short: "Küche" })).toHaveLength(2);
  });

  it("hält die kurzen TV-Zeilen für 1280 px knapp", () => {
    expect(roomMetaShort({ tasksVisible: true, openCount: 5 })).toBe("5 offen");
    expect(roomMetaShort({ tasksVisible: false, openCount: null })).toBe("privat");
    expect(
      deviceStatusShort({
        status: {
          kind: "rotation",
          personId: "nico",
          personName: "Nico",
          nextId: "lukas",
          nextName: "Lukas",
        },
      }),
    ).toBe("Nico → Lukas");
    expect(deviceStatusShort({ status: { kind: "tv", on: true } })).toBe("läuft");
    expect(
      deviceStatusShort({
        status: { kind: "room", tasksVisible: true, openCount: 3, weekPoints: 7, roomName: "Küche" },
      }),
    ).toBe("3 offen");
    expect(
      deviceStatusShort({
        status: { kind: "room", tasksVisible: false, openCount: null, weekPoints: null, roomName: "Bad" },
      }),
    ).toBe("privat");
  });

  it("gibt die Geräte je Ebene mit Status zurück", () => {
    const view = buildHaus3dView(snapshot(), { viewerId: "nico", tvOn: true });
    const ug = view.floors.find((floor) => floor.floor === "0")!;
    expect(ug.devices.map((device) => device.type)).toContain("waschmaschine");
    const eg = view.floors.find((floor) => floor.floor === "1")!;
    expect(eg.devices.map((device) => device.type)).toEqual(
      expect.arrayContaining(["spuelmaschine", "herd", "kuehlschrank", "tv", "terrasse"]),
    );
    const herd = eg.devices.find((device) => device.type === "herd")!;
    expect(deviceStatusLine(herd)).toBe("1 offen · 7 Punkte diese Woche");
  });
});
