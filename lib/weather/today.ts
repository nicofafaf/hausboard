/**
 * Grobe Wetterzeile für heute. Die Quelle ist absichtlich klein und
 * austauschbar: Open-Meteo braucht keinen Schlüssel. Bei jedem Fehler gibt es
 * `null`, dann zeigt die Oberfläche einfach nichts an.
 */
export interface TodayWeather {
  rain: boolean;
  temperatureC: number;
  label: string;
}

export interface WeatherProvider {
  getToday(): Promise<TodayWeather | null>;
}

const DEFAULT_LAT = 49.192;
const DEFAULT_LON = 9.221;

/** Regen ja/nein aus Wettercode, aktueller Menge und Tageswahrscheinlichkeit. */
export function classifyWeather(input: {
  weatherCode: number;
  precipitation: number;
  rainProbability: number;
}): boolean {
  if (input.precipitation > 0.1) return true;
  if (input.weatherCode >= 51 && input.weatherCode <= 99) return true;
  return input.rainProbability >= 50;
}

export const openMeteoProvider: WeatherProvider = {
  async getToday() {
    const lat = Number(process.env.WEATHER_LAT ?? DEFAULT_LAT);
    const lon = Number(process.env.WEATHER_LON ?? DEFAULT_LON);
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      "&current=temperature_2m,precipitation,weather_code" +
      "&daily=precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=1";

    const response = await fetch(url, {
      signal: AbortSignal.timeout(2500),
      next: { revalidate: 1800 },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      current?: {
        temperature_2m?: unknown;
        precipitation?: unknown;
        weather_code?: unknown;
      };
      daily?: { precipitation_probability_max?: unknown[] };
    };
    const temperature = Number(data.current?.temperature_2m);
    const precipitation = Number(data.current?.precipitation);
    const code = Number(data.current?.weather_code);
    const probability = Number(data.daily?.precipitation_probability_max?.[0]);
    if (![temperature, precipitation, code, probability].every(Number.isFinite)) return null;

    const rain = classifyWeather({
      weatherCode: code,
      precipitation,
      rainProbability: probability,
    });
    return {
      rain,
      temperatureC: Math.round(temperature),
      label: rain ? "Regen" : "trocken",
    };
  },
};

export async function getTodayWeather(
  provider: WeatherProvider = openMeteoProvider,
): Promise<TodayWeather | null> {
  try {
    return await provider.getToday();
  } catch {
    return null;
  }
}
