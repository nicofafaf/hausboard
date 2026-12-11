/**
 * Echte Abfuhrtermine der Abfallwirtschaft Landkreis Heilbronn.
 *
 * Quelle ist das offizielle abfall.io-Widget der Kreis-Seite
 * (aw-landkreis-heilbronn.de → Abfallkalender). Die Abfragekette ist die des
 * Widgets: Gemeinde → Straße → Hausnummer → Termine. Geladen wird nur, was
 * heute oder später liegt; die Termine stehen danach in der Datenbank.
 *
 * Der Schlüssel ist öffentlich: er steht im Quelltext der Kreis-Seite.
 */
import { addDays, type DayKey } from "../date";
import type { WasteKind, WasteTerm } from "./waste";

const INIT_URL = "https://api.abfall.io";
const GQL_URL = "https://widgets.abfall.io/graphql";
const USER_AGENT = "HausBoard/1.0 (+https://hausboard.nsu.de)";
const TIMEOUT_MS = 8000;

export const WASTE_SOURCE_LABEL = "Abfallwirtschaft Landkreis Heilbronn";

/** Öffentlicher Widget-Schlüssel der Kreis-Seite; per Umgebung überschreibbar. */
const FALLBACK_KEY = "be047b0bf308c04e4dab7240aa418381";

/** Müllart der Quelle → interner Schlüssel. */
const ART_KIND: Record<string, WasteKind> = {
  Bioabfall: "bio",
  Restabfall: "rest",
  "Gelbe Tonne": "gelb",
  Papiertonne: "papier",
  Schadstoffe: "schadstoff",
};

export interface WasteSourceConfig {
  key: string;
  city: string;
  street: string;
  houseNumber: string;
  /** Ortsteil, nur nötig, wenn eine Straße mehrfach vorkommt. */
  district: string;
  /** Wie weit voraus geladen wird, in Tagen. */
  horizonDays: number;
}

export interface WasteSourceGroup {
  kind: WasteKind;
  /** Termine dieser Müllart, aufsteigend, ohne Doppel. */
  terms: WasteTerm[];
}

export interface WasteSourceResult {
  city: string;
  street: string;
  houseNumber: string;
  /** Termine je Müllart. */
  groups: WasteSourceGroup[];
  /** Anzahl je Müllart – für Bericht und Prüfung. */
  countByKind: Partial<Record<WasteKind, number>>;
  total: number;
  fetchedOn: DayKey;
}

/** Adresse, die der Haushalt einmal festgelegt hat (Rathausstraße 39/1). */
export function wasteSourceConfig(
  env: Record<string, string | undefined> = process.env,
): WasteSourceConfig {
  const horizon = Number(env.ABFALL_VORLAUF_TAGE ?? 400);
  return {
    key: String(env.ABFALL_API_KEY ?? "").trim() || FALLBACK_KEY,
    city: String(env.ABFALL_ORT ?? "").trim() || "Neckarsulm",
    street: String(env.ABFALL_STRASSE ?? "").trim() || "Rathausstraße",
    houseNumber: String(env.ABFALL_HAUSNUMMER ?? "").trim() || "39/1",
    district: String(env.ABFALL_BEZIRK ?? "").trim(),
    horizonDays: Number.isFinite(horizon) && horizon > 0 ? Math.trunc(horizon) : 400,
  };
}

function normalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/\+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

interface Place {
  id: string;
  name: string;
  idHouseNumber?: string | null;
  appointmentsSupported?: boolean | null;
}

interface Street {
  id: string;
  name: string;
  idHouseNumber?: string | null;
}

interface HouseNumber {
  id: string;
  name: string;
}

interface Appointment {
  date?: string | null;
  wasteType?: { name?: string | null } | null;
}

function pickByName(entries: Place[], wanted: string, was: string): Place {
  const needle = normalize(wanted);
  const exact = entries.filter((entry) => normalize(entry.name) === needle);
  if (exact.length === 1) return exact[0];

  const partial = entries.filter((entry) => normalize(entry.name).includes(needle));
  if (partial.length === 1) return partial[0];

  if (partial.length > 1 || exact.length > 1) {
    const list = (partial.length > 1 ? partial : exact).map((entry) => entry.name).join(", ");
    throw new Error(`„${wanted}“ passt auf mehrere ${was}: ${list}.`);
  }
  const known = entries.map((entry) => entry.name).join(", ") || "keine";
  throw new Error(`Kein ${was} „${wanted}“ gefunden. Bekannt: ${known}.`);
}

function pickHouseNumber(entries: HouseNumber[], wanted: string): HouseNumber {
  if (entries.length === 0) {
    throw new Error("Die Quelle liefert für diese Straße keine Hausnummern.");
  }
  const needle = normalize(wanted);
  const exact = entries.filter((entry) => normalize(entry.name) === needle);
  if (exact.length === 1) return exact[0];

  const all = entries.filter((entry) => normalize(entry.name).startsWith("alle hausnummern"));
  if (all.length === 1) return all[0];
  if (entries.length === 1) return entries[0];

  const known = entries.map((entry) => entry.name).join(", ");
  throw new Error(`Hausnummer „${wanted}“ nicht gefunden. Bekannt: ${known}.`);
}

/** Antwort des Widgets → Termine je Müllart, aufsteigend und ohne Doppel. */
export function toTerms(appointments: Appointment[]): {
  groups: WasteSourceGroup[];
  countByKind: Partial<Record<WasteKind, number>>;
  total: number;
} {
  const seen = new Set<string>();
  const byKind = new Map<WasteKind, WasteTerm[]>();
  const countByKind: Partial<Record<WasteKind, number>> = {};

  for (const entry of appointments) {
    const date = String(entry?.date ?? "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const art = String(entry?.wasteType?.name ?? "").trim();
    const kind = ART_KIND[art];
    if (!kind) continue;

    const key = `${kind}|${date}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const list = byKind.get(kind) ?? [];
    list.push({ date, active: true });
    byKind.set(kind, list);
  }

  const groups: WasteSourceGroup[] = [...byKind.entries()]
    .map(([kind, terms]) => ({
      kind,
      terms: terms.sort((a, b) => a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => a.kind.localeCompare(b.kind));

  let total = 0;
  for (const group of groups) {
    countByKind[group.kind] = group.terms.length;
    total += group.terms.length;
  }

  return { groups, countByKind, total };
}

export interface FetchOptions {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  /** Heute als Tages-Schlüssel; im Test fest setzbar. */
  today: DayKey;
}

/**
 * Holt die Termine für die feste Adresse. Wirft bei jedem Fehler einen Satz,
 * den die Seite ruhig anzeigen kann.
 */
export async function fetchWasteSource({
  env = process.env,
  fetchImpl = fetch,
  today,
}: FetchOptions): Promise<WasteSourceResult> {
  const config = wasteSourceConfig(env);
  const call = async (url: string, init?: RequestInit) => {
    const response = await fetchImpl(url, {
      ...init,
      headers: { "user-agent": USER_AGENT, accept: "application/json", ...init?.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Die Abfuhrtermine antworten mit HTTP ${response.status}.`);
    }
    return (await response.json()) as Record<string, unknown>;
  };

  const init = await call(`${INIT_URL}?key=${encodeURIComponent(config.key)}`);
  const apiKey = typeof init.apiKey === "string" ? init.apiKey : "";
  if (!apiKey) throw new Error("Die Quelle hat keinen Schlüssel geliefert.");

  const gql = async <T>(query: string, variables: Record<string, unknown>): Promise<T> => {
    const payload = await call(GQL_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-abfallplus-api-key": apiKey },
      body: JSON.stringify({ query, variables }),
    });
    const errors = payload.errors;
    if (Array.isArray(errors) && errors.length > 0) {
      const first = errors[0] as { message?: string } | undefined;
      throw new Error(first?.message ?? "Die Abfrage wurde abgelehnt.");
    }
    return (payload.data ?? {}) as T;
  };

  const cities = await gql<{ cities?: Place[] }>(
    `query GetCities($query: String) { cities(query: $query) { id name idHouseNumber appointmentsSupported } }`,
    { query: config.city },
  );
  const supported = (cities.cities ?? []).filter((city) => city.appointmentsSupported !== false);
  if (supported.length === 0) {
    throw new Error(`Keine Gemeinde „${config.city}“ mit Abfuhrterminen gefunden.`);
  }
  const city = pickByName(supported, config.city, "Ort");

  let idHouseNumber = city.idHouseNumber ?? null;
  let streetName = config.street;

  if (!idHouseNumber) {
    const districtData = await gql<{ city?: { districts?: Place[] } }>(
      `query GetDistricts($cityId: ID!) { city(id: $cityId) { districts { id name idHouseNumber } } }`,
      { cityId: city.id },
    );
    const districts = districtData.city?.districts ?? [];

    const candidates: { street: Street; districtId: string | null }[] = [];
    if (districts.length === 0) {
      const data = await gql<{ city?: { streets?: Street[] } }>(
        `query GetStreets($id: ID!) { city(id: $id) { streets { id name idHouseNumber } } }`,
        { id: city.id },
      );
      for (const street of data.city?.streets ?? []) {
        candidates.push({ street, districtId: null });
      }
    } else {
      const chosen = config.district
        ? pickByName(districts, config.district, "Ortsteil")
        : districts.length === 1
          ? districts[0]
          : null;
      for (const district of chosen ? [chosen] : districts) {
        const data = await gql<{ district?: { streets?: Street[] } }>(
          `query GetStreets($id: ID!) { district(id: $id) { streets { id name idHouseNumber } } }`,
          { id: district.id },
        );
        for (const street of data.district?.streets ?? []) {
          candidates.push({ street, districtId: district.id });
        }
      }
    }

    const wanted = normalize(config.street);
    const exact = candidates.filter((entry) => normalize(entry.street.name) === wanted);
    const pool =
      exact.length > 0
        ? exact
        : candidates.filter((entry) => normalize(entry.street.name).includes(wanted));

    if (pool.length === 0) {
      throw new Error(`Keine Straße „${config.street}“ in ${city.name} gefunden.`);
    }
    if (pool.length > 1) {
      throw new Error(`„${config.street}“ gibt es in ${city.name} mehrfach.`);
    }

    const found = pool[0];
    streetName = found.street.name;
    idHouseNumber = found.street.idHouseNumber ?? null;

    if (!idHouseNumber) {
      const data = await gql<{ street?: { houseNumbers?: HouseNumber[] } }>(
        `query GetHouseNumbers($streetId: ID!, $idDistrict: ID) {
           street(id: $streetId) { houseNumbers(idDistrict: $idDistrict) { id name } }
         }`,
        { streetId: found.street.id, idDistrict: found.districtId },
      );
      idHouseNumber = pickHouseNumber(data.street?.houseNumbers ?? [], config.houseNumber).id;
    }
  }

  if (!idHouseNumber) {
    throw new Error("Die Quelle konnte zu dieser Adresse keinen Abfuhrbezirk bestimmen.");
  }

  const dateMax = addDays(today, config.horizonDays);
  const data = await gql<{ appointments?: Appointment[] }>(
    `query Query($idHouseNumber: ID!, $wasteTypes: [ID], $dateMin: Date, $dateMax: Date, $showInactive: Boolean) {
       appointments(idHouseNumber: $idHouseNumber, wasteTypes: $wasteTypes, dateMin: $dateMin, dateMax: $dateMax, showInactive: $showInactive) {
         date
         wasteType { name }
       }
     }`,
    {
      idHouseNumber: String(idHouseNumber),
      wasteTypes: null,
      dateMin: today,
      dateMax,
      showInactive: false,
    },
  );

  const { groups, countByKind, total } = toTerms(data.appointments ?? []);
  if (total === 0) {
    throw new Error(
      `Die Quelle liefert für ${streetName} in ${city.name} keine Termine ab ${today}.`,
    );
  }

  return {
    city: city.name,
    street: streetName,
    houseNumber: config.houseNumber,
    groups,
    countByKind,
    total,
    fetchedOn: today,
  };
}
