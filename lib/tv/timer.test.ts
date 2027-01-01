import { describe, expect, it } from "vitest";
import {
  formatiereZeit,
  timerAndereArt,
  timerAnteil,
  timerNaechsteMinute,
  timerReset,
  timerRest,
  timerStart,
  timerTick,
  timerToggle,
  timerWaehleMinute,
} from "./timer";

const t0 = 2_000_000;

describe("W5 Timer am TV", () => {
  it("startet mit voller Zeit und bleibt ohne Drift", () => {
    const start = timerStart("aufgabe", 10);
    expect(start.phase).toBe("idle");
    expect(timerRest(start, t0)).toBe(600_000);
    const running = timerToggle(start, t0);
    expect(running.phase).toBe("running");
    expect(running.endsAt).toBe(t0 + 600_000);
    expect(timerRest(running, t0 + 61_000)).toBe(539_000);
    expect(timerRest(running, t0 + 121_000)).toBe(479_000);
  });

  it("pausiert, hält an und läuft mit dem Rest weiter", () => {
    const running = timerToggle(timerStart("spiel", 5), t0);
    const paused = timerToggle(running, t0 + 60_000);
    expect(paused.phase).toBe("paused");
    expect(paused.restMs).toBe(240_000);
    expect(paused.endsAt).toBeNull();
    expect(timerRest(paused, t0 + 999_000)).toBe(240_000);
    const weiter = timerToggle(paused, t0 + 100_000);
    expect(weiter.phase).toBe("running");
    expect(weiter.endsAt).toBe(t0 + 340_000);
  });

  it("wird fertig, wenn die Zeit abläuft, und startet aus fertig neu", () => {
    const running = timerToggle(timerStart("aufgabe", 5), t0);
    const tick = timerTick(running, t0 + 300_000);
    expect(tick.phase).toBe("done");
    expect(tick.restMs).toBe(0);
    expect(tick.endsAt).toBeNull();
    const nochmal = timerToggle(tick, t0 + 400_000);
    expect(nochmal.phase).toBe("running");
    expect(nochmal.endsAt).toBe(t0 + 700_000);
  });

  it("setzt per Neu zurück und wechselt Minuten und Art nur im Stand", () => {
    const running = timerToggle(timerStart("aufgabe", 15), t0);
    expect(timerWaehleMinute(running, 30).minutes).toBe(15);
    expect(timerAndereArt(running).art).toBe("aufgabe");
    const neu = timerReset(running);
    expect(neu.phase).toBe("idle");
    expect(neu.restMs).toBe(900_000);
    expect(timerNaechsteMinute(neu, 1).minutes).toBe(20);
    expect(timerNaechsteMinute(neu, -1).minutes).toBe(10);
    expect(timerWaehleMinute(neu, 30).restMs).toBe(1_800_000);
    expect(timerAndereArt(neu).art).toBe("spiel");
  });

  it("formatiert MM:SS und den Anteil", () => {
    expect(formatiereZeit(0)).toBe("00:00");
    expect(formatiereZeit(1)).toBe("00:01");
    expect(formatiereZeit(59_001)).toBe("01:00");
    expect(formatiereZeit(600_000)).toBe("10:00");
    expect(formatiereZeit(-5)).toBe("00:00");
    const running = timerToggle(timerStart("aufgabe", 10), t0);
    expect(timerAnteil(running, t0)).toBe(1);
    expect(timerAnteil(running, t0 + 300_000)).toBe(0.5);
    expect(timerAnteil(running, t0 + 900_000)).toBe(0);
  });
});
