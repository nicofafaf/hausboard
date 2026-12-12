import { describe, expect, it } from "vitest";
import {
  BAND_CARD_GAP,
  BAND_CARD_WIDTH_PHONE,
  BAND_CARD_WIDTH_TV,
  BAND_DURATION_MS,
  BAND_FINAL_HOLD_MS,
  BAND_HOLD_MS,
  BAND_START_SPEED,
  BAND_STEP_MS,
  bandCardCenter,
  bandDistance,
  bandEase,
  bandOffset,
  bandSnapAt,
  bandSnapOffset,
  bandTargetIndex,
  bandTickIndex,
} from "./band";

describe("Aufdeck-Band", () => {
  it("startet mit 1400 px/s und reist 1493,33 px in 3,2 s", () => {
    expect(BAND_START_SPEED).toBe(1400);
    expect(BAND_DURATION_MS).toBe(3200);
    expect(bandDistance()).toBeCloseTo(1493.33, 1);
  });

  it("bremst weich von 0 auf 1", () => {
    expect(bandEase(0)).toBe(0);
    expect(bandEase(1)).toBe(1);
    let previous = 0;
    for (let step = 1; step <= 20; step += 1) {
      const value = bandEase(step / 20);
      expect(value).toBeGreaterThan(previous);
      previous = value;
    }
  });

  it("legt am Ende die ganze Strecke zurück", () => {
    const distance = bandDistance();
    expect(bandOffset(0, distance)).toBe(0);
    expect(bandOffset(1, distance)).toBeCloseTo(distance, 6);
  });

  it("wählt die Zielkarte für Handy und TV", () => {
    const distance = bandDistance();
    expect(
      bandTargetIndex({
        distance,
        cardWidth: BAND_CARD_WIDTH_PHONE,
        gap: BAND_CARD_GAP,
        viewportWidth: 390,
      }),
    ).toBe(8);
    expect(
      bandTargetIndex({
        distance,
        cardWidth: BAND_CARD_WIDTH_TV,
        gap: BAND_CARD_GAP,
        viewportWidth: 1280,
      }),
    ).toBe(5);
  });

  it("setzt die Zielkarte exakt in die Mitte", () => {
    const distance = bandDistance();
    for (const [viewportWidth, cardWidth] of [
      [390, BAND_CARD_WIDTH_PHONE],
      [1280, BAND_CARD_WIDTH_TV],
    ] as const) {
      const targetIndex = bandTargetIndex({
        distance,
        cardWidth,
        gap: BAND_CARD_GAP,
        viewportWidth,
      });
      const offset = bandSnapOffset({
        targetIndex,
        cardWidth,
        gap: BAND_CARD_GAP,
        viewportWidth,
      });
      expect(bandCardCenter(targetIndex, cardWidth, BAND_CARD_GAP, offset)).toBeCloseTo(
        viewportWidth / 2,
        6,
      );
    }
  });

  it("zählt die Karten an der Mittellinie mit", () => {
    const cardWidth = BAND_CARD_WIDTH_PHONE;
    const gap = BAND_CARD_GAP;
    const viewportWidth = 390;
    const first = bandTickIndex(0, cardWidth, gap, viewportWidth);
    const later = bandTickIndex(600, cardWidth, gap, viewportWidth);
    expect(later).toBeGreaterThan(first);
  });

  it("rastet nach 3,2 s ein und hält die Taktung", () => {
    expect(bandSnapAt()).toBe(3200);
    expect(BAND_STEP_MS).toBe(3600);
    expect(BAND_HOLD_MS).toBe(400);
    expect(BAND_FINAL_HOLD_MS).toBe(1200);
  });
});
