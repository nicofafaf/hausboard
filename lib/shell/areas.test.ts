import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AREAS,
  AREA_COUNT,
  AREA_IDS,
  TV_ACTION,
  areaAnnouncement,
  areaAt,
  areaForPath,
  areaPaths,
  clampArea,
  nextArea,
} from "./areas";
import { AREA_ITEMS, ADMIN_NAV, AREA_NAV, FRIEND_NAV, GUEST_NAV, moreNav, navFor, primaryNav } from "./nav";
import {
  START_CARDS,
  START_CARD_IDS,
  isStartCard,
  startCard,
  startCardStage,
} from "@/lib/tv/startCards";

const ROOT = join(__dirname, "..", "..");
const APP = join(ROOT, "app");

/** Prüft, ob eine Route eine Seite oder ein Handler in app/ ist. */
function routeExists(href: string): boolean {
  const clean = href.split("?")[0].replace(/\/+$/, "") || "/";
  const candidates = [
    join(APP, clean, "page.tsx"),
    join(APP, clean, "route.ts"),
    join(APP, "(shell)", clean, "page.tsx"),
    join(APP, "(welt)", clean, "page.tsx"),
  ];
  return candidates.some((path) => existsSync(path));
}

describe("Bereichsmodell", () => {
  it("hat genau fünf Bereiche in fester Reihenfolge", () => {
    expect(AREA_COUNT).toBe(5);
    expect(AREA_IDS).toEqual(["heute", "alltag", "kueche", "spiele", "haus"]);
    expect(AREAS.map((area) => area.order)).toEqual([1, 2, 3, 4, 5]);
    expect(AREAS.map((area) => area.title)).toEqual(["Heute", "Alltag", "Küche", "Spiele", "Haus"]);
  });

  it("führt TV nicht als Bereich, sondern als Aktion", () => {
    expect(AREAS.some((area) => (area.id as string) === "tv")).toBe(false);
    expect(TV_ACTION.label).toBe("TV steuern");
    expect(TV_ACTION.href).toBe("/fernbedienung");
    expect(routeExists(TV_ACTION.href)).toBe(true);
  });

  it("gibt jedem Bereich Titel, Route, Symbol, Keyart und Unterseiten", () => {
    for (const area of AREAS) {
      expect(area.title.length).toBeGreaterThan(2);
      expect(area.href.startsWith("/")).toBe(true);
      expect(area.tvHref.startsWith("/tv/")).toBe(true);
      expect(area.art.startsWith("/art/keyart/")).toBe(true);
      expect(area.subs.length).toBeGreaterThan(0);
      expect(area.hint.length).toBeGreaterThan(2);
      expect(routeExists(area.href)).toBe(true);
      expect(routeExists(area.tvHref)).toBe(true);
      for (const sub of area.subs) expect(routeExists(sub.href)).toBe(true);
      for (const sub of area.tvSubs) expect(routeExists(sub.href)).toBe(true);
    }
  });

  it("ordnet jeden Pfad genau einem Bereich zu", () => {
    for (const area of AREAS) {
      for (const href of areaPaths(area)) {
        expect(areaForPath(href)?.id).toBe(area.id);
      }
    }
    expect(areaForPath("/woche/zug")?.id).toBe("alltag");
    expect(areaForPath("/essen/kisten")?.id).toBe("kueche");
    expect(areaForPath("/spiele/welt")?.id).toBe("spiele");
    expect(areaForPath("/haus/3d")?.id).toBe("haus");
    expect(areaForPath("/unbekannt")).toBeNull();
  });
});

describe("Leisten", () => {
  it("zeigt jeden Bereich genau einmal in jeder Leiste", () => {
    for (const items of [primaryNav(), primaryNav(AREA_NAV), primaryNav(FRIEND_NAV), primaryNav(GUEST_NAV)]) {
      expect(items.map((item) => item.area)).toEqual(AREA_IDS);
    }
    for (const role of ["ADMIN", "FAMILY", "FRIEND", "GUEST"]) {
      const items = primaryNav(navFor(role));
      expect(items.map((item) => item.label)).toEqual(["Heute", "Alltag", "Küche", "Spiele", "Haus"]);
      expect(new Set(items.map((item) => item.href)).size).toBe(5);
      expect(items.some((item) => item.label === "TV")).toBe(false);
    }
    expect(primaryNav(ADMIN_NAV)).toHaveLength(5);
    expect(primaryNav(AREA_NAV)).toHaveLength(5);
    expect(primaryNav(FRIEND_NAV)).toHaveLength(5);
    expect(primaryNav(GUEST_NAV)).toHaveLength(5);
  });

  it("hat dieselbe Reihenfolge wie das Bereichsmodell", () => {
    expect(AREA_ITEMS.map((item) => item.label)).toEqual(AREAS.map((area) => area.title));
    expect(AREA_ITEMS.map((item) => item.href)).toEqual(AREAS.map((area) => area.href));
  });

  it("legt seltene Ziele ins Band „Mehr“", () => {
    expect(moreNav(navFor("ADMIN")).map((item) => item.href)).toContain("/verwalten");
    expect(moreNav(navFor("GUEST")).map((item) => item.href)).not.toContain("/verwalten");
    expect(navFor("TV")).toEqual([]);
  });
});

describe("Startkarten", () => {
  it("hat dieselben fünf Bereiche wie das Modell", () => {
    expect(START_CARD_IDS).toEqual(AREA_IDS);
    expect(START_CARDS.map((card) => card.slug)).toEqual(AREA_IDS);
    expect(START_CARDS.map((card) => card.titel)).toEqual(AREAS.map((area) => area.title));
    expect(START_CARDS.map((card) => card.href)).toEqual(AREAS.map((area) => area.tvHref));
    expect(START_CARDS.map((card) => card.startArt)).toEqual(AREAS.map((area) => area.art));
  });

  it("gibt der Fernbedienung alle Aktionen einer Karte mit, auch die Haus-Übersicht", () => {
    for (const card of START_CARDS) {
      const area = AREAS.find((entry) => entry.id === card.slug);
      expect(card.aktionen).toEqual((area?.tvSubs ?? []).map((sub) => ({ label: sub.label, href: sub.href })));
    }
    // Die Haus-Aktion „Übersicht“ darf nicht mehr hinter slice(0, 3) fallen.
    expect(startCard("haus").aktionen).toEqual([
      { label: "Haus", href: "/tv/haus" },
      { label: "Chronik", href: "/tv/chronik" },
      { label: "Rückblick", href: "/tv/rueckblick" },
      { label: "Übersicht", href: "/tv/uebersicht" },
    ]);
  });

  it("kennt jede Karte der Fernbedienung und führt sie zu einer Bühne", () => {
    for (const id of START_CARD_IDS) {
      expect(isStartCard(id)).toBe(true);
      expect(startCardStage(id)).toBeTruthy();
      expect(startCard(id).href.startsWith("/tv/")).toBe(true);
    }
    expect(isStartCard("tv")).toBe(false);
  });
});

describe("nextArea", () => {
  it("läuft vorwärts um", () => {
    expect(nextArea(0, 1)).toBe(1);
    expect(nextArea(3, 1)).toBe(4);
    expect(nextArea(4, 1)).toBe(0);
  });

  it("läuft rückwärts um", () => {
    expect(nextArea(0, -1)).toBe(4);
    expect(nextArea(1, -1)).toBe(0);
    expect(nextArea(4, -1)).toBe(3);
  });

  it("bewegt sich ohne Richtung nicht", () => {
    expect(nextArea(3, 0)).toBe(3);
  });

  it("kommt mit beliebigen Zählern und Indizes zurecht", () => {
    expect(nextArea(2, 1, 3)).toBe(0);
    expect(nextArea(2, -1, 3)).toBe(1);
    expect(nextArea(9, 1, 5)).toBe(0);
    expect(nextArea(0, 1, 0)).toBe(0);
    expect(nextArea(Number.NaN, 1)).toBe(1);
  });

  it("bleibt nach fünf Schritten wieder am Anfang", () => {
    let index = 0;
    for (let step = 0; step < AREA_COUNT; step += 1) index = nextArea(index, 1);
    expect(index).toBe(0);
  });
});

describe("Sichten auf einen Bereich", () => {
  it("begrenzt Indizes", () => {
    expect(clampArea(-3)).toBe(0);
    expect(clampArea(99)).toBe(4);
    expect(areaAt(99).id).toBe("haus");
  });

  it("sagt den aktiven Bereich an", () => {
    expect(areaAnnouncement(0)).toBe("Bereich 1 von 5: Heute");
    expect(areaAnnouncement(2)).toBe("Bereich 3 von 5: Küche");
    expect(areaAnnouncement(4)).toBe("Bereich 5 von 5: Haus");
  });
});
