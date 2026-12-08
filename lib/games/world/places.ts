import placesJson from "@/data/world/places.json";
import type { Place, PlaceCredit } from "@/lib/games/wo-liegt-was/logic";

export type WorldPlaceKind = "personal" | "known" | "seasonal" | "event";
export type WorldCategory =
  | "night"
  | "culture"
  | "food"
  | "outdoor"
  | "sight"
  | "transport"
  | "seasonal"
  | "personal";

export interface WorldOpening {
  label: string;
  source: string;
  checkedAt: string;
}

export interface WorldPhoto {
  src: string;
  alt: string;
  credit: PlaceCredit;
}

export interface WorldPlace {
  id: string;
  name: string;
  kind: WorldPlaceKind;
  category: WorldCategory;
  area: string;
  address?: string;
  lat?: number;
  lon?: number;
  mapPin: boolean;
  pinNote?: string;
  internalOnly?: boolean;
  private?: boolean;
  photoPending?: boolean;
  photo?: WorldPhoto;
  facts: string[];
  opening?: WorldOpening;
  bestTime?: string;
  avoidTime?: string;
  story: string;
  tags: string[];
  resolution: string;
  altText: string;
  checkedAt: string;
}

export const WORLD_PLACES = (placesJson as { places: WorldPlace[] }).places;

export const WORLD_PINS = WORLD_PLACES.filter((place) => place.mapPin);

/**
 * Übersetzt das kanonische Ortsmodell in das Format des bestehenden
 * „Wo liegt was?“-Spiels. Pending-Orte bekommen bewusst kein Bild und keinen
 * Credit; die Oberfläche zeigt dafür einen neutralen Platzhalter.
 */
export function worldGamePlaces(): Place[] {
  return WORLD_PINS.flatMap((place) => {
    if (typeof place.lat !== "number" || typeof place.lon !== "number") return [];
    const pending = place.photoPending === true || !place.photo;
    return [
      {
        id: place.id,
        name: place.name,
        bucket: "local" as const,
        lat: place.lat,
        lon: place.lon,
        zoomStart: 2,
        zoomMax: 4,
        questionImage: pending ? undefined : place.photo?.src,
        answerImage: pending ? undefined : place.photo?.src,
        resolution: place.resolution,
        credit: pending ? undefined : place.photo?.credit,
        altText: place.altText,
        photoPending: pending,
      },
    ];
  });
}
