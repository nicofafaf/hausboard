import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { lastProbePunkt, lastProbeZusammenfassung, zaehleRunnableBaum, leseProzesse } from "../scripts/lib/lastmessung.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bewerteVerwerfen } from "../scripts/lib/verwerfen.mjs";

describe("W28 P2: Eigene Pruefprozesse von fremder Momentanlast trennen", () => {
  it("zieht den Pruef-Baum von der Momentanlast ab", () => {
    const p = lastProbePunkt(10000, 20, 12, 30, 8);
    expect(p.runnable).toBe(30);
    expect(p.harness).toBe(8);
    expect(p.momentan).toMatchObject({ gesamt: 22, eigen: 12, fremd: 10 });
  });
  it("wertet Harness-Werte in der Zusammenfassung aus", () => {
    const punkte = [lastProbePunkt(0, 12, 12, 20, 4), lastProbePunkt(10000, 13, 12, 24, 8)];
    const z = lastProbeZusammenfassung(punkte);
    expect(z.momentanHarnessMax).toBe(8);
    expect(z.momentanHarnessMittel).toBe(6);
    expect(z.momentanFremdMax).toBe(4);
  });
  it("zaehlt nur laufbereite Prozesse im Prozessbaum", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "w28-proc-"));
    try {
      const anlegen = (pid: number, zustand: string, ppid: number, comm = "node") => {
        fs.mkdirSync(path.join(root, String(pid)));
        fs.writeFileSync(path.join(root, String(pid), "stat"), `${pid} (${comm}) ${zustand} ${ppid} 0 0\n`);
      };
      anlegen(100, "S", 1, "check");
      anlegen(101, "R", 100, "chromium");
      anlegen(102, "R", 101, "a) b");
      anlegen(103, "S", 100, "server");
      anlegen(200, "R", 1, "yes");
      expect(leseProzesse(root)).toHaveLength(5);
      expect(zaehleRunnableBaum(100, root)).toBe(2);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
  it("verwirft nicht durch eigene Pruefprozesse", () => {
    const punkte = [0, 1, 2, 3].map((i) => lastProbePunkt(i * 10000, 20, 12, 48, 16));
    const r = bewerteVerwerfen(punkte);
    expect(r.maxFolgeMomentan).toBe(0);
    expect(r.verworfen).toBe(false);
  });
});
