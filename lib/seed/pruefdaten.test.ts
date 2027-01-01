import { describe, expect, it } from "vitest";
import {
  addTage,
  bauePruefdatenPlan,
  berlinTodayKey,
  pruefdatenAktiv,
  PRUEF_EINKAUF,
  PRUEF_FOTO_DATA_URL,
  PRUEF_FOTO_PERSON_ID,
  PRUEF_PAUSE_ID,
  PRUEF_TASK_HANDOVER_ID,
  waehleTauschTask,
} from "./pruefdaten";

const tasks = [
  { id: "garten_maehen", title: "Rasen mähen", scope: "shared", rhythm: { type: "weekly" } },
  { id: "priv_bett", title: "Bett", scope: "private", rhythm: { type: "weekly" } },
  { id: "bad_einmal", title: "Einmalig", scope: "shared", rhythm: { type: "once" } },
  { id: "kueche_wischen", title: "Küche wischen", scope: "shared", rhythm: { type: "weekly" } },
];

describe("W6 Prüfdaten", () => {
  it("schaltet Prüfdaten über Umgebung", () => {
    expect(pruefdatenAktiv({ NODE_ENV: "production" })).toBe(false);
    expect(pruefdatenAktiv({ NODE_ENV: "production", HAUSBOARD_SEED_PRUEFDATEN: "1" })).toBe(true);
    expect(pruefdatenAktiv({ NODE_ENV: "development", HAUSBOARD_SEED_PRUEFDATEN: "0" })).toBe(false);
    expect(pruefdatenAktiv({ TV_CHECK_DATABASE_URL: "postgres://x" })).toBe(true);
    expect(pruefdatenAktiv({})).toBe(true);
    expect(pruefdatenAktiv({ NODE_ENV: "production", HAUSBOARD_TV_CHECK: "1" })).toBe(true);
  });

  it("sammelt, addiert und rechnet in Berlin", () => {
    expect(berlinTodayKey(new Date("2027-01-01T23:30:00Z"))).toBe("2027-01-02");
    expect(addTage("2027-01-30", 3)).toBe("2027-02-02");
  });

  it("wählt eine ruhige gemeinsame Aufgabe für den Tausch", () => {
    expect(waehleTauschTask(tasks)?.id).toBe("kueche_wischen");
    expect(waehleTauschTask(tasks, ["kueche_wischen"])).toBeNull();
  });

  it("baut den Plan mit festen IDs und vier Artikeln", () => {
    const plan = bauePruefdatenPlan(tasks, new Date("2027-01-01T10:00:00Z"));
    expect(plan.handoverId).toBe(PRUEF_TASK_HANDOVER_ID);
    expect(plan.pauseId).toBe(PRUEF_PAUSE_ID);
    expect(plan.taskId).toBe("kueche_wischen");
    expect(plan.startsOn).toBe("2027-01-01");
    expect(plan.endsOn).toBe("2027-01-04");
    expect(plan.einkauf).toHaveLength(4);
    expect(PRUEF_EINKAUF.map((a) => a.name)).toEqual(["Milch", "Brot", "Tomaten", "Spülmittel"]);
  });

  it("hält ein kleines Testfoto für die TV-Diashow bereit", () => {
    expect(PRUEF_FOTO_PERSON_ID).toBe("selina");
    expect(PRUEF_FOTO_DATA_URL.startsWith("data:image/png;base64,")).toBe(true);
    expect(PRUEF_FOTO_DATA_URL.length).toBeLessThan(4_000);
  });
});
