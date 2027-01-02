import { describe, expect, it } from "vitest";

// W21 P3: Momentanlast ueber /proc/stat.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { cpuLastAus } from "../scripts/lib/lastmessung.mjs";

const stat = (cpu0: number[], cpu1: number[]) =>
  [
    `cpu  ${cpu0.join(" ")}`,
    `cpu0 ${cpu1.join(" ")}`,
    `cpu1 ${cpu1.join(" ")}`,
    `cpu2 ${cpu1.join(" ")}`,
    `cpu3 ${cpu1.join(" ")}`,
  ].join("\n");

describe("W21 P3: CPU-Zeitvergleich", () => {
  it("rechnet die Auslastung auf die Kernzahl um", () => {
    // 4 Kerne, je 50 % beschaeftigt: 100 zu 100 Einheiten, davon 50 idle.
    expect(cpuLastAus(stat([0, 0, 0, 100], [0, 0, 0, 100]), stat([100, 0, 0, 200], [25, 0, 0, 150]))).toBe(2);
    // Voll ausgelastet: 4.0; Leerlauf: 0.
    expect(cpuLastAus(stat([0, 0, 0, 100], [0, 0, 0, 100]), stat([100, 0, 0, 100], [25, 0, 0, 175]))).toBe(4);
    expect(cpuLastAus(stat([0, 0, 0, 100], [0, 0, 0, 100]), stat([0, 0, 0, 200], [0, 0, 0, 200]))).toBe(0);
  });
});
