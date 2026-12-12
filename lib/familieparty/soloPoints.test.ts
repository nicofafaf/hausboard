import { describe, expect, it } from "vitest";
import { formatSoloPoints, soloPoints } from "./soloPoints";

describe("Solo-Punkte", () => {
  it("gibt Treffern zehn Punkte je Treffer", () => {
    expect(soloPoints("karte-01-hafen-blitz", 7)).toBe(70);
    expect(soloPoints("karte-06-rathaus-sortieren", 1)).toBe(10);
  });

  it("belohnt kleine Abweichungen bei Schätzungen", () => {
    expect(soloPoints("karte-04-neckarturm-wie-weit", 0)).toBe(100);
    expect(soloPoints("karte-04-neckarturm-wie-weit", 250)).toBe(50);
    expect(soloPoints("karte-04-neckarturm-wie-weit", 500)).toBe(0);
    expect(soloPoints("karte-10-wartberg-hoehenblick", 160)).toBe(68);
    expect(soloPoints("karte-11-theresienwiese-lueckenlauf", 22.4)).toBe(55);
  });

  it("belohnt kleine Abweichungen in Zentimetern und Feldern", () => {
    expect(soloPoints("karte-08-neckarsteg-pegel", 25)).toBe(50);
    expect(soloPoints("karte-05-altstadt-wo-war-das", 2)).toBe(60);
  });

  it("belohnt schnelle Zeiten", () => {
    expect(soloPoints("karte-12-schleuse-torpuzzle", 15)).toBe(83);
    expect(soloPoints("karte-12-schleuse-torpuzzle", 90)).toBe(0);
  });

  it("bleibt zwischen null und hundert", () => {
    expect(soloPoints("karte-01-hafen-blitz", 99)).toBe(100);
    expect(soloPoints("karte-01-hafen-blitz", -5)).toBe(0);
    expect(soloPoints("karte-04-neckarturm-wie-weit", 9000)).toBe(0);
  });

  it("schreibt die Punktzahl mit Einheit", () => {
    expect(formatSoloPoints(70)).toBe("70 Punkte");
  });
});
