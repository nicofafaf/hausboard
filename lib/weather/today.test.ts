import { describe, expect, it } from "vitest";
import { classifyWeather, getTodayWeather, type WeatherProvider } from "./today";

describe("Wetter heute", () => {
  it("erkennt Regen aus Menge, Code oder Wahrscheinlichkeit", () => {
    expect(classifyWeather({ weatherCode: 1, precipitation: 0.2, rainProbability: 0 })).toBe(true);
    expect(classifyWeather({ weatherCode: 61, precipitation: 0, rainProbability: 0 })).toBe(true);
    expect(classifyWeather({ weatherCode: 1, precipitation: 0, rainProbability: 60 })).toBe(true);
    expect(classifyWeather({ weatherCode: 1, precipitation: 0, rainProbability: 10 })).toBe(false);
  });

  it("gibt bei einem Fehler nichts zurück", async () => {
    const broken: WeatherProvider = {
      async getToday() {
        throw new Error("offline");
      },
    };
    await expect(getTodayWeather(broken)).resolves.toBeNull();
  });
});
