import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { schreibeLockHeartbeatVerlauf } from "../scripts/lib/lock-heartbeat.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { wrapperLaufUrteil } from "../scripts/lib/burner-start.mjs";

const welle = (zeit: string, warnungen = 0) => ({
  zeit,
  ok: true,
  deltaMs: 5000,
  buildHeartbeatWarnungAnzahl: warnungen,
  buildHeartbeatWarnungen: warnungen > 0 ? ["Stufe 4: Ausreisser"] : [],
  buildHeartbeatAusreisserStufen: warnungen > 0 ? [4] : [],
  buildHeartbeatToleranz: null,
  buildHeartbeatLast: [],
});

describe("W39 P1: Heartbeat-Verlauf rotieren und Warnanstieg im Wrapper", () => {
  it("rotieren ab 20 Eintraegen den aeltesten Eintrag in ein Jahresarchiv", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p1-test-"));
    try {
      const datei = path.join(tmp, "wellen", "lock-heartbeat-verlauf.json");
      fs.mkdirSync(path.dirname(datei), { recursive: true });
      const alt = Array.from({ length: 20 }, (_, i) => welle(`2026-12-31T12:00:${String(i).padStart(2, "0")}.000Z`));
      fs.writeFileSync(datei, JSON.stringify({ laeufe: alt, warnTrend: null }));
      const r = schreibeLockHeartbeatVerlauf(datei, welle("2027-01-01T12:00:00.000Z", 1));
      expect(r.verlauf).toHaveLength(20);
      expect(r.verlauf[0].zeit).toBe("2026-12-31T12:00:01.000Z");
      expect(r.verlauf.at(-1).zeit).toBe("2027-01-01T12:00:00.000Z");
      expect(r.archiviert).toBe(1);
      expect(r.jahresArchiv.dateien).toHaveLength(1);
      expect(r.jahresArchiv.dateien[0]).toContain(path.join("archiv", "lock-heartbeat-verlauf-2026.json"));
      const archiv = JSON.parse(fs.readFileSync(r.jahresArchiv.dateien[0], "utf8"));
      expect(archiv.jahr).toBe(2026);
      expect(archiv.eintraege).toHaveLength(1);
      expect(archiv.eintraege[0].zeit).toBe("2026-12-31T12:00:00.000Z");
      expect(JSON.parse(fs.readFileSync(datei, "utf8")).laeufe).toHaveLength(20);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("erkennen eine ueber zwei Laeufe steigende Warnungszahl als roten Wrapper-Grund", () => {
    const bericht = {
      rot: 0,
      ergebnisse: [],
      lockHeartbeat: {
        ok: true,
        warnTrend: {
          laeufe: 3,
          warnungAnzahl: [0, 1, 2],
          warnungSumme: 3,
          warnungMax: 2,
          warnungTrend: { trend: "steigend", aenderungMs: 1, vorher: 1, letzter: 2, deltas: [0, 1, 2] },
          letzteWarnungen: ["Stufe 4: Ausreisser", "Stufe 8: Ausreisser"],
        },
      },
    };
    const u = wrapperLaufUrteil(bericht, { status: 0 });
    expect(u.erfolg).toBe(false);
    expect(u.gueltig).toBe(true);
    expect(u.roteGruende).toEqual([
      expect.objectContaining({
        name: "Lock-Heartbeat-Warnungen",
        grund: expect.stringContaining("Warnungszahl steigt"),
      }),
    ]);
    const ruhig = wrapperLaufUrteil(
      { ...bericht, lockHeartbeat: { ...bericht.lockHeartbeat, warnTrend: { ...bericht.lockHeartbeat.warnTrend, warnungAnzahl: [2, 2], warnungTrend: { trend: "gleich", aenderungMs: 0 } } } },
      { status: 0 },
    );
    expect(ruhig.erfolg).toBe(true);
    expect(ruhig.roteGruende).toHaveLength(0);
  });
});
