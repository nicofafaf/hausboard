import type { WorldPlace } from "./places";

export const MAP_CENTER = { lat: 49.16, lon: 9.205 };
export const MAP_SPAN = { lat: 0.13, lon: 0.14 };
export const MAP_TILT = 0.62;

export interface MapPoint {
  x: number;
  y: number;
}

/** Sucht mit Umlauten, ß und ohne Akzente identisch. */
export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenVariants(token: string): string[] {
  const variants = new Set([token]);
  variants.add(token.replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u"));
  variants.add(token.replace(/ss/g, "s"));
  return [...variants];
}

const CATEGORY_SEARCH: Record<string, string> = {
  night: "nacht",
  culture: "kultur",
  food: "essen",
  outdoor: "draussen",
  sight: "ort",
  transport: "technik",
  seasonal: "saison",
  personal: "persoenlich",
};

export function placeSearchText(place: WorldPlace): string {
  return normalizeSearch(
    [
      place.name,
      place.address ?? "",
      place.category,
      CATEGORY_SEARCH[place.category] ?? "",
      place.area,
      ...place.tags,
      ...place.facts,
      place.pinNote ?? "",
    ].join(" "),
  );
}

export function matchesPlace(place: WorldPlace, query: string): boolean {
  const normalized = normalizeSearch(query);
  if (!normalized) return true;
  const haystack = placeSearchText(place);
  return normalized
    .split(" ")
    .every((token) => tokenVariants(token).some((variant) => haystack.includes(variant)));
}

/**
 * Projektion auf die runde Scheibe: drehen, dann perspektivisch stauchen.
 * Die Pins selbst werden nicht mitgedreht, damit sie aufrecht bleiben.
 */
export function projectPlace(
  place: Pick<WorldPlace, "lat" | "lon">,
  angle: number,
  zoom: number,
): MapPoint {
  const lat = place.lat ?? MAP_CENTER.lat;
  const lon = place.lon ?? MAP_CENTER.lon;
  const x = 50 + ((lon - MAP_CENTER.lon) / MAP_SPAN.lon) * 86;
  const y = 50 - ((lat - MAP_CENTER.lat) / MAP_SPAN.lat) * 86;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotatedX = (x - 50) * cos - (y - 50) * sin;
  const rotatedY = (x - 50) * sin + (y - 50) * cos;
  return {
    x: Math.max(3, Math.min(97, 50 + rotatedX * zoom)),
    y: Math.max(3, Math.min(97, 50 + rotatedY * zoom * MAP_TILT)),
  };
}

export interface LaidOutPin {
  place: WorldPlace;
  truth: MapPoint;
  point: MapPoint;
}

/**
 * Einfache Kollisionsauflösung. Der echte Punkt bleibt als Leader-Linie
 * sichtbar; nur der anklickbare Pin wird ein paar Prozent verschoben.
 */
export function layoutPins(
  places: WorldPlace[],
  angle: number,
  zoom: number,
  minDistance = 9,
): LaidOutPin[] {
  const pins = places.map((place) => {
    const truth = projectPlace(place, angle, zoom);
    return { place, truth, point: { ...truth } };
  });

  for (let round = 0; round < 8; round += 1) {
    for (let i = 0; i < pins.length; i += 1) {
      for (let j = i + 1; j < pins.length; j += 1) {
        const a = pins[i].point;
        const b = pins[j].point;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let distance = Math.hypot(dx, dy);
        if (distance >= minDistance) continue;
        if (distance < 0.001) {
          dx = i % 2 === 0 ? 0.01 : -0.01;
          dy = j % 2 === 0 ? 0.01 : -0.01;
          distance = Math.hypot(dx, dy);
        }
        const push = (minDistance - distance) / 2 + 0.2;
        const ux = dx / distance;
        const uy = dy / distance;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
    for (const pin of pins) {
      pin.point.x = Math.max(5, Math.min(95, pin.point.x));
      pin.point.y = Math.max(5, Math.min(95, pin.point.y));
    }
  }
  return pins;
}
