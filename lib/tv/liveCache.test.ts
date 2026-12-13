import { describe, expect, it, vi } from "vitest";
import { createLiveCache } from "./liveCache";

function payload(stamp: string) {
  return { stamp, view: { stamp } as never };
}

describe("Gemeinsame Auswertung für alle TVs", () => {
  it("rechnet bei drei Abfragen in derselben Sekunde nur einmal", async () => {
    let time = 0;
    const cache = createLiveCache<{ stamp: string }>({ clock: () => time, ttlMs: 1000 });
    const load = vi.fn(async () => payload("a"));

    const first = await cache.get(load);
    time = 200;
    const second = await cache.get(load);
    time = 900;
    const third = await cache.get(load);

    expect(load).toHaveBeenCalledTimes(1);
    expect(first.hit).toBe(false);
    expect(second.hit).toBe(true);
    expect(third.hit).toBe(true);
    expect(second.payload.stamp).toBe(first.payload.stamp);
    expect(third.payload).toBe(first.payload);
    expect(cache.stats()).toEqual({ loads: 1, hits: 2 });
  });

  it("rechnet nach einer Sekunde neu", async () => {
    let time = 0;
    const cache = createLiveCache<{ stamp: string }>({ clock: () => time, ttlMs: 1000 });
    const load = vi.fn(async () => payload("a"));
    await cache.get(load);
    time = 1000;
    const second = await cache.get(load);
    expect(load).toHaveBeenCalledTimes(2);
    expect(second.hit).toBe(false);
  });

  it("lässt gleichzeitige TVs auf ein Ergebnis warten", async () => {
    const cache = createLiveCache<{ stamp: string }>({ ttlMs: 1000 });
    let release: (value: { stamp: string; view: { stamp: string } }) => void = () => {};
    const load = vi.fn(
      () =>
        new Promise<{ stamp: string; view: { stamp: string } }>((resolve) => {
          release = resolve;
        }),
    );
    const all = Promise.all([cache.get(load), cache.get(load), cache.get(load)]);
    release(payload("a"));
    const results = await all;
    expect(load).toHaveBeenCalledTimes(1);
    expect(results.map((entry) => entry.hit)).toEqual([false, true, true]);
    expect(cache.stats()).toEqual({ loads: 1, hits: 2 });
  });

  it("rechnet nach clear() sofort neu", async () => {
    const cache = createLiveCache<{ stamp: string }>({ ttlMs: 1000 });
    const load = vi.fn(async () => payload("a"));
    await cache.get(load);
    cache.clear();
    const second = await cache.get(load);
    expect(load).toHaveBeenCalledTimes(2);
    expect(second.hit).toBe(false);
  });

  it("gibt auch nach einem Fehler wieder frei", async () => {
    const cache = createLiveCache<{ stamp: string }>({ ttlMs: 1000 });
    const failing = vi.fn(async () => {
      throw new Error("Datenbank weg");
    });
    await expect(cache.get(failing)).rejects.toThrow("Datenbank weg");
    const load = vi.fn(async () => payload("a"));
    await expect(cache.get(load)).resolves.toMatchObject({ hit: false });
    expect(load).toHaveBeenCalledTimes(1);
  });
});
