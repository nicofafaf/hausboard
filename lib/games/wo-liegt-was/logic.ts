import placesJson from "@/data/wo-liegt-was/places.json";
import { worldGamePlaces } from "@/lib/games/world/places";

export type PlaceBucket = "world" | "dach" | "europe" | "local";

export interface PlaceCredit {
  source: string;
  license: string;
  author: string;
  url: string;
}

export interface Place {
  id: string;
  name: string;
  bucket: PlaceBucket;
  lat: number;
  lon: number;
  zoomStart: number;
  zoomMax: number;
  questionImage?: string;
  answerImage?: string;
  resolution: string;
  credit?: PlaceCredit;
  altText: string;
  /** Noch kein geprüftes Foto: Die Oberfläche zeigt einen neutralen Platzhalter. */
  photoPending?: boolean;
}

export type LatLon = { lat: number; lon: number };

export interface PinSubmission {
  playerId: string;
  pin: LatLon;
  distanceKm: number;
  points: number;
  gold: boolean;
  at: number;
}

export interface PinGameState {
  places: Place[];
  index: number;
  zoom: number;
  zoomLockedUntil: number;
  pins: Record<string, LatLon>;
  submissions: PinSubmission[];
  /** Summe über alle bereits aufgelösten Orte. */
  scores: Record<string, number>;
  submitted: Record<string, boolean>;
  goldAwarded: boolean;
  phase: "frage" | "aufloesung" | "ende";
  startedAt: number;
  practice: boolean;
}

const EARTH_RADIUS_KM = 6371.0088;

export function haversineKm(a: LatLon, b: LatLon): number {
  const rad = (value: number) => (value * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const lat1 = rad(a.lat);
  const lat2 = rad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function goldRadiusKm(bucket: PlaceBucket): number {
  if (bucket === "world") return 25;
  if (bucket === "local") return 0.2;
  return 2;
}

export function isValidPlace(value: unknown): value is Place {
  if (!value || typeof value !== "object") return false;
  const place = value as Partial<Place>;
  const credit = place.credit as Partial<PlaceCredit> | undefined;
  const pending = place.photoPending === true;
  const completeCredit = Boolean(
    credit &&
      typeof credit.source === "string" &&
      credit.source.length > 0 &&
      typeof credit.license === "string" &&
      credit.license.length > 0 &&
      typeof credit.author === "string" &&
      credit.author.length > 0 &&
      typeof credit.url === "string" &&
      credit.url.length > 0,
  );
  const completePhoto = Boolean(
    typeof place.questionImage === "string" &&
      place.questionImage.length > 0 &&
      typeof place.answerImage === "string" &&
      place.answerImage.length > 0,
  );
  // Ein Pending-Ort darf weder ein Bild noch einen Credit tragen: Kein Bild ist
  // besser als ein falsches Bild und ein falscher Bildnachweis.
  const photoState = pending
    ? place.questionImage === undefined &&
      place.answerImage === undefined &&
      place.credit === undefined
    : completePhoto && completeCredit;
  return Boolean(
    place.id &&
      place.name &&
      (place.bucket === "world" || place.bucket === "dach" || place.bucket === "europe" || place.bucket === "local") &&
      typeof place.lat === "number" &&
      Number.isFinite(place.lat) &&
      place.lat >= -90 &&
      place.lat <= 90 &&
      typeof place.lon === "number" &&
      Number.isFinite(place.lon) &&
      place.lon >= -180 &&
      place.lon <= 180 &&
      typeof place.zoomStart === "number" &&
      typeof place.zoomMax === "number" &&
      Number.isInteger(place.zoomStart) &&
      Number.isInteger(place.zoomMax) &&
      place.zoomStart >= 1 &&
      place.zoomStart <= 4 &&
      place.zoomMax >= place.zoomStart &&
      place.zoomMax <= 4 &&
      typeof place.resolution === "string" &&
      typeof place.altText === "string" &&
      photoState,
  );
}

/** Orte ohne vollständige Lizenzangabe werden nie ins Spiel geladen. */
export function loadPlaces(raw: unknown = placesJson.places): Place[] {
  if (!Array.isArray(raw)) throw new Error("Ortsdaten müssen eine Liste sein.");
  return raw.filter(isValidPlace).map((place) => ({
    ...place,
    ...(place.credit ? { credit: { ...place.credit } } : {}),
  }));
}

/** Welt-/DACH-Orte plus die kanonischen lokalen Pins aus `data/world/places.json`. */
export const ALL_PLACES: Place[] = [...loadPlaces(), ...worldGamePlaces()];

export function placeBuckets(places: Place[]): PlaceBucket[] {
  return [...new Set(places.map((place) => place.bucket))];
}

/**
 * Zieht ohne Doppelte und nie zwei Orte aus demselben Topf hintereinander.
 * Lokale Orte sind nur dabei, wenn eine Haushalts-Person mitspielt.
 */
export function pickPlaces(
  places: Place[],
  count: number,
  options: { hasLocalPlayer?: boolean; random?: () => number } = {},
): Place[] {
  const random = options.random ?? Math.random;
  const pool = places.filter(
    (place) => place.bucket !== "local" || options.hasLocalPlayer === true,
  );
  const picked: Place[] = [];
  const used = new Set<string>();
  let lastBucket: PlaceBucket | null = null;
  while (picked.length < count) {
    const candidates = pool.filter(
      (place) => !used.has(place.id) && place.bucket !== lastBucket,
    );
    const fallback = pool.filter((place) => !used.has(place.id));
    const available = candidates.length > 0 ? candidates : fallback;
    if (available.length === 0) break;
    const place = available[Math.floor(Math.min(0.999999, Math.max(0, random())) * available.length)];
    picked.push(place);
    used.add(place.id);
    lastBucket = place.bucket;
  }
  return picked;
}

export function mapPoint(lat: number, lon: number): { x: number; y: number } {
  return {
    x: ((lon + 180) / 360) * 1000,
    y: ((90 - lat) / 180) * 500,
  };
}

export function mapPointToLatLon(x: number, y: number): LatLon {
  return { lat: 90 - (y / 500) * 180, lon: (x / 1000) * 360 - 180 };
}

/** Rechnet einen Bildschirmpunkt durch die aktuelle Karten-Transformation zurück. */
export function screenToGeo(
  screenX: number,
  screenY: number,
  center: { x: number; y: number },
  scale: number,
): LatLon {
  const x = (screenX - (500 - center.x * scale)) / scale;
  const y = (screenY - (250 - center.y * scale)) / scale;
  return mapPointToLatLon(Math.max(0, Math.min(1000, x)), Math.max(0, Math.min(500, y)));
}

/** Vier Zoomstufen: 1 Welt, 2 Kontinent, 3 Region, 4 Stadt. */
export function startZoom(place: Place): number {
  return place.bucket === "world" ? 1 : 2;
}

export function zoomStep(state: PinGameState, delta: number, now: number): PinGameState {
  if (now < state.zoomLockedUntil) return state;
  const next = Math.max(1, Math.min(4, state.zoom + Math.sign(delta)));
  if (next === state.zoom) return state;
  return { ...state, zoom: next, zoomLockedUntil: now + 600 };
}

export function createPinGame(
  places: Place[],
  now: number,
  options: { practice?: boolean } = {},
): PinGameState {
  if (places.length === 0) throw new Error("Keine gültigen Orte.");
  return {
    places,
    index: 0,
    zoom: startZoom(places[0]),
    zoomLockedUntil: 0,
    pins: {},
    submissions: [],
    scores: {},
    submitted: {},
    goldAwarded: false,
    phase: "frage",
    startedAt: now,
    practice: options.practice ?? false,
  };
}

export function currentPlace(state: PinGameState): Place {
  return state.places[state.index];
}

/** Handy und TV setzen dieselbe normalisierte Koordinate. */
export function setPin(
  state: PinGameState,
  playerId: string,
  pin: LatLon,
  now: number,
  finalize = true,
): PinGameState {
  if (state.phase !== "frage") return state;
  if (state.submitted[playerId]) return state;
  if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) return state;
  if (pin.lat < -90 || pin.lat > 90 || pin.lon < -180 || pin.lon > 180) return state;
  return {
    ...state,
    pins: { ...state.pins, [playerId]: { lat: pin.lat, lon: pin.lon } },
    submitted: finalize ? { ...state.submitted, [playerId]: true } : state.submitted,
  };
}

export function allPinsIn(state: PinGameState, playerIds: string[]): boolean {
  return playerIds.every((id) => state.submitted[id]);
}

/**
 * Wertet einen Ort: Haversine pro Person; 8/5/3/2 bei klarer Rangfolge,
 * exakt gleiche Distanzen teilen die Rangsumme.
 */
export function scorePlace(
  state: PinGameState,
  playerIds: string[],
): PinSubmission[] {
  const place = currentPlace(state);
  const rows = playerIds
    .filter((id) => state.submitted[id])
    .map((id) => ({
      playerId: id,
      pin: state.pins[id],
      distanceKm: haversineKm(state.pins[id], place),
      points: 0,
      gold: false,
      at: 0,
    }));
  const ranked = [...rows].sort((a, b) => a.distanceKm - b.distanceKm);
  let index = 0;
  while (index < ranked.length) {
    let end = index;
    while (end + 1 < ranked.length && Math.abs(ranked[end + 1].distanceKm - ranked[index].distanceKm) < 1e-9) {
      end += 1;
    }
    const slots = [8, 5, 3, 2];
    const share = slots.slice(index, end + 1).reduce((sum, value) => sum + value, 0);
    const points = Math.round((share / (end - index + 1)) * 10) / 10;
    for (let cursor = index; cursor <= end; cursor += 1) ranked[cursor].points = points;
    index = end + 1;
  }
  const radius = goldRadiusKm(place.bucket);
  for (const row of ranked) row.gold = row.distanceKm <= radius;
  return ranked;
}

export function resolvePlace(
  state: PinGameState,
  playerIds: string[],
  now: number,
): PinGameState {
  if (state.phase !== "frage") return state;
  const scored = scorePlace(state, playerIds);
  const gold = scored.some((row) => row.gold) && !state.goldAwarded;
  const scores = { ...state.scores };
  for (const row of scored) scores[row.playerId] = (scores[row.playerId] ?? 0) + row.points;
  return {
    ...state,
    phase: "aufloesung",
    submissions: scored.map((row) => ({ ...row, at: now })),
    scores,
    goldAwarded: state.goldAwarded || gold,
  };
}

export function nextPlace(state: PinGameState, now: number): PinGameState {
  if (state.index + 1 >= state.places.length) {
    return { ...state, phase: "ende" };
  }
  const index = state.index + 1;
  return {
    ...state,
    index,
    zoom: startZoom(state.places[index]),
    zoomLockedUntil: now + 600,
    pins: {},
    submissions: [],
    submitted: {},
    phase: "frage",
  };
}

export function totalScores(state: PinGameState, playerIds: string[]): Record<string, number> {
  return Object.fromEntries(playerIds.map((id) => [id, state.scores[id] ?? 0]));
}
