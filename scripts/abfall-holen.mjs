#!/usr/bin/env node
/**
 * Abfuhrtermine von der Quelle selbst holen und als JSON ablegen.
 *
 *   npm run abfall:holen -- [--datei data/abfall-neckarsulm.json]
 *
 * Dieses Skript schreibt ausschließlich die Datei. In die Datenbank kommt der
 * Stand erst über `scripts/abfall-import.mjs` – so lässt sich ein Abruf erst
 * ansehen, bevor er den Müllplan verändert.
 *
 * Quelle ist das abfall.io-Widget (Abfallwirtschaft Landkreis Heilbronn):
 *   GET  https://api.abfall.io?key=<ABFALL_API_KEY>   → { apiKey, settings }
 *   POST https://widgets.abfall.io/graphql            → Header x-abfallplus-api-key
 *
 * Die Abfragekette ist die des offiziellen Widgets (nachgelesen im
 * Wizard-Skript von waste_collection_schedule, `abfall_io_graphql.py`):
 *   cities(query) → idHouseNumber | city.districts → streets → houseNumbers
 *   houseNumber/direct idHouseNumber → appointments(dateMin, dateMax)
 * Gesucht wird über die Namen, nicht über fest eingetragene IDs.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const INIT_URL = "https://api.abfall.io";
const GQL_URL = "https://widgets.abfall.io/graphql";
const QUELLE = "Abfallwirtschaft Landkreis Heilbronn (abfall.io)";
const DEFAULT_DATEI = join("data", "abfall-neckarsulm.json");
const DEFAULT_HAUSNUMMER = "Alle Hausnummern";
const DEFAULT_SPANNE = 400;

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0";

const CITIES_QUERY = `
query GetCities($query: String) {
  cities(query: $query) {
    id
    name
    idHouseNumber
    districtsCount
    appointmentsSupported
  }
}
`;

const DISTRICTS_QUERY = `
query GetDistricts($cityId: ID!) {
  city(id: $cityId) {
    districts {
      id
      name
      idHouseNumber
    }
  }
}
`;

/** `parentType` ist "city" oder "district" – die Abfrage ist sonst gleich. */
function streetsQuery(parentType) {
  const type = parentType === "district" ? "district" : "city";
  return `
query GetStreets($id: ID!) {
  ${type}(id: $id) {
    streets {
      id
      name
      idHouseNumber
    }
  }
}
`;
}

const HOUSE_NUMBERS_QUERY = `
query GetHouseNumbers($streetId: ID!, $idDistrict: ID) {
  street(id: $streetId) {
    houseNumbers(idDistrict: $idDistrict) {
      id
      name
    }
  }
}
`;

const APPOINTMENTS_QUERY = `
query Query($idHouseNumber: ID!, $wasteTypes: [ID], $dateMin: Date, $dateMax: Date, $showInactive: Boolean) {
  appointments(idHouseNumber: $idHouseNumber, wasteTypes: $wasteTypes, dateMin: $dateMin, dateMax: $dateMax, showInactive: $showInactive) {
    date
    wasteType {
      name
    }
  }
}
`;

function normalize(value) {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/\+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function isDayKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function todayKey(heute = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(heute);
}

function addDays(dayKey, days) {
  const date = new Date(`${dayKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Umgebungsvariablen prüfen und in eine Konfiguration übersetzen. */
export function resolveConfig(env = process.env) {
  const missing = [];
  const apiKey = String(env.ABFALL_API_KEY ?? "").trim();
  const ort = String(env.ABFALL_ORT ?? "").trim();
  const strasse = String(env.ABFALL_STRASSE ?? "").trim();

  if (!apiKey) missing.push("ABFALL_API_KEY");
  if (!ort) missing.push("ABFALL_ORT");
  if (!strasse) missing.push("ABFALL_STRASSE");

  if (missing.length > 0) {
    const satz =
      missing.length === 1
        ? `Es fehlt die Variable ${missing[0]}.`
        : `Es fehlen die Variablen ${missing.join(", ")}.`;
    throw new Error(`${satz} In /opt/hausboard/.env eintragen (Vorlage: .env.example).`);
  }

  const spanne = Number(env.ABFALL_JAHRESSPANNE ?? DEFAULT_SPANNE);
  return {
    apiKey,
    ort,
    strasse,
    hausnummer: String(env.ABFALL_HAUSNUMMER ?? DEFAULT_HAUSNUMMER).trim() || DEFAULT_HAUSNUMMER,
    bezirk: String(env.ABFALL_BEZIRK ?? "").trim(),
    spanne: Number.isFinite(spanne) && spanne > 0 ? Math.trunc(spanne) : DEFAULT_SPANNE,
  };
}

/** Genauer Treffer, sonst der einzige Teiltreffer – sonst ein klarer Fehler. */
export function pickByName(entries, wanted, was) {
  const needle = normalize(wanted);
  const exact = entries.filter((entry) => normalize(entry.name) === needle);
  if (exact.length === 1) return exact[0];

  const partial = entries.filter((entry) => normalize(entry.name).includes(needle));
  if (partial.length === 1) return partial[0];

  const bekannt = entries.map((entry) => entry.name).join(", ") || "keine";
  if (partial.length > 1 || exact.length > 1) {
    throw new Error(
      `„${wanted}“ passt auf mehrere ${was}: ${(partial.length > 1 ? partial : exact)
        .map((entry) => entry.name)
        .join(", ")}. Bitte genauer angeben.`,
    );
  }
  throw new Error(`Kein ${was} „${wanted}“ gefunden. Bekannt: ${bekannt}.`);
}

/** Hausnummer wählen: exakt, sonst „Alle Hausnummern“, sonst die einzige. */
export function pickHouseNumber(entries, wanted) {
  if (entries.length === 0) {
    throw new Error("Für diese Straße liefert die Quelle keine Hausnummern.");
  }

  const needle = normalize(wanted);
  const exact = entries.filter((entry) => normalize(entry.name) === needle);
  if (exact.length === 1) return exact[0];

  const all = entries.filter((entry) => normalize(entry.name).startsWith("alle hausnummern"));
  if (all.length === 1) return all[0];

  if (entries.length === 1) return entries[0];

  throw new Error(
    `Hausnummer „${wanted}“ nicht gefunden. Bekannt: ${entries.map((entry) => entry.name).join(", ")}.`,
  );
}

/** Termine aus der Antwort in die Dateistruktur überführen (dedupliziert). */
export function toDocument({ ort, strasse, appointments, stand }) {
  const seen = new Set();
  const termine = [];

  for (const entry of appointments ?? []) {
    const datum = String(entry?.date ?? "").slice(0, 10);
    const art = String(entry?.wasteType?.name ?? "").trim();
    if (!isDayKey(datum) || !art) continue;

    const key = `${datum}|${art}`;
    if (seen.has(key)) continue;
    seen.add(key);
    termine.push({ datum, art });
  }

  termine.sort((a, b) => a.datum.localeCompare(b.datum) || a.art.localeCompare(b.art));

  return { ort, strasse, quelle: QUELLE, stand, termine };
}

/**
 * Kompletter Abruf. `fetchImpl` ist injizierbar, damit Tests ohne Netz laufen;
 * die Datenbank wird hier nirgends angefasst.
 */
export async function fetchTermine({
  env = process.env,
  fetchImpl = globalThis.fetch,
  heute = new Date(),
} = {}) {
  const config = resolveConfig(env);
  const stand = todayKey(heute);

  const init = await fetchImpl(`${INIT_URL}?key=${encodeURIComponent(config.apiKey)}`, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
  });
  if (init.status === 401) {
    throw new Error(
      "Der API-Key wurde abgelehnt. ABFALL_API_KEY prüfen (er steht auf der Abfuhrtermine-Seite des Landkreises im Netzwerk-Tab).",
    );
  }
  if (!init.ok) throw new Error(`Die Quelle antwortet mit HTTP ${init.status}.`);

  const configJson = await init.json();
  const apiKey = configJson?.apiKey;
  if (!apiKey) throw new Error("Die Quelle hat keinen API-Schlüssel geliefert.");

  const gql = async (query, variables) => {
    const response = await fetchImpl(GQL_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": USER_AGENT,
        "x-abfallplus-api-key": apiKey,
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) throw new Error(`Die Abfrage antwortet mit HTTP ${response.status}.`);
    const payload = await response.json();
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
      throw new Error(`Abfrage abgelehnt: ${payload.errors[0]?.message ?? "unbekannter Fehler"}`);
    }
    return payload?.data ?? {};
  };

  // 1. Stadt/Gemeinde über den Namen suchen.
  const cities = (await gql(CITIES_QUERY, { query: config.ort }))?.cities ?? [];
  const supported = cities.filter((city) => city?.appointmentsSupported !== false);
  if (supported.length === 0) {
    throw new Error(`Keine Gemeinde „${config.ort}“ mit Abfuhrterminen gefunden.`);
  }
  const city = pickByName(supported, config.ort, "Ort");

  // 2. Über Bezirk/Straße/Hausnummer zur Adresse kommen.
  let idHouseNumber = city.idHouseNumber ?? null;
  let districtId = null;
  let strasseName = config.strasse;

  if (!idHouseNumber) {
    const districts = (await gql(DISTRICTS_QUERY, { cityId: city.id }))?.city?.districts ?? [];

    const streetCandidates = [];
    if (districts.length === 0) {
      const streets = (await gql(streetsQuery("city"), { id: city.id }))?.city?.streets ?? [];
      for (const street of streets) streetCandidates.push({ street, districtId: null });
    } else {
      const chosen = config.bezirk
        ? pickByName(districts, config.bezirk, "Bezirk")
        : districts.length === 1
          ? districts[0]
          : null;

      const lookIn = chosen ? [chosen] : districts;
      for (const district of lookIn) {
        const streets =
          (await gql(streetsQuery("district"), { id: district.id }))?.district?.streets ?? [];
        for (const street of streets) {
          streetCandidates.push({ street, districtId: district.id });
        }
      }
    }

    const matches = streetCandidates.filter(
      (entry) => normalize(entry.street.name) === normalize(config.strasse),
    );
    const pool = matches.length > 0
      ? matches
      : streetCandidates.filter((entry) =>
          normalize(entry.street.name).includes(normalize(config.strasse)),
        );

    if (pool.length === 0) {
      throw new Error(
        `Keine Straße „${config.strasse}“ in ${city.name} gefunden. ABFALL_STRASSE prüfen.`,
      );
    }
    if (pool.length > 1) {
      throw new Error(
        `„${config.strasse}“ gibt es in ${city.name} mehrfach. Bitte ABFALL_BEZIRK setzen.`,
      );
    }

    const { street, districtId: foundDistrict } = pool[0];
    districtId = foundDistrict;
    strasseName = street.name;
    idHouseNumber = street.idHouseNumber ?? null;

    if (!idHouseNumber) {
      const houseNumbers = (await gql(HOUSE_NUMBERS_QUERY, { streetId: street.id, idDistrict: districtId }))
        ?.street?.houseNumbers ?? [];
      idHouseNumber = pickHouseNumber(houseNumbers, config.hausnummer).id;
    }
  }

  if (!idHouseNumber) {
    throw new Error("Die Quelle konnte zu dieser Adresse keine Hausnummer bestimmen.");
  }

  // 3. Termine holen.
  const dateMin = stand;
  const dateMax = addDays(stand, config.spanne);
  const appointments =
    (await gql(APPOINTMENTS_QUERY, {
      idHouseNumber: String(idHouseNumber),
      wasteTypes: null,
      dateMin,
      dateMax,
      showInactive: false,
    }))?.appointments ?? [];

  if (appointments.length === 0) {
    throw new Error(
      `Die Quelle liefert für ${strasseName} in ${city.name} keine Termine zwischen ${dateMin} und ${dateMax}.`,
    );
  }

  return toDocument({ ort: city.name, strasse: strasseName, appointments, stand });
}

export async function writeDocument(document, datei = DEFAULT_DATEI) {
  await mkdir(dirname(datei), { recursive: true });
  await writeFile(datei, `${JSON.stringify(document, null, 2)}\n`, "utf8");
}

export function parseArgs(argv) {
  const args = { datei: DEFAULT_DATEI, help: false };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h" || arg === "help") {
      args.help = true;
      continue;
    }
    if (arg === "--datei" || arg === "-d") {
      const value = argv[index + 1];
      if (!value || value.startsWith("-")) {
        throw new Error("Nach --datei fehlt ein Pfad, z. B. --datei data/abfall-neckarsulm.json.");
      }
      args.datei = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("--datei=")) {
      const value = arg.slice("--datei=".length);
      if (!value) throw new Error("Nach --datei= fehlt ein Pfad.");
      args.datei = value;
      continue;
    }

    throw new Error(`Unbekannte Angabe „${arg}“. Hilfe: npm run abfall:holen -- --help`);
  }

  return args;
}

function usage() {
  console.log(
    [
      "",
      "HausBoard · Abfuhrtermine holen",
      "",
      "  npm run abfall:holen                      Termine abrufen und die JSON-Datei schreiben",
      "  npm run abfall:holen -- --datei <pfad>    eine andere Datei schreiben",
      "",
      "Voraussetzungen in der Umgebung: ABFALL_API_KEY, ABFALL_ORT, ABFALL_STRASSE.",
      "Optional: ABFALL_HAUSNUMMER (Standard „Alle Hausnummern“), ABFALL_BEZIRK.",
      "",
      "Die Datenbank wird dabei nicht angefasst – dafür ist der Import zuständig.",
      "",
    ].join("\n"),
  );
}

export async function run(argv, env = process.env, { fetchImpl, heute, datei } = {}) {
  const args = parseArgs(argv);
  if (args.help) {
    usage();
    return 0;
  }

  try {
    const document = await fetchTermine({ env, fetchImpl, heute });
    const ziel = datei ?? args.datei;
    await writeDocument(document, ziel);

    const proArt = new Map();
    for (const entry of document.termine) {
      proArt.set(entry.art, (proArt.get(entry.art) ?? 0) + 1);
    }

    console.log("");
    console.log("HausBoard · Abfuhrtermine geholt");
    console.log("");
    console.log(`  ${document.ort}, ${document.strasse} · Stand ${document.stand}`);
    for (const [art, count] of [...proArt.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      console.log(`  ${art}: ${count}`);
    }
    console.log("");
    console.log(`  ${document.termine.length} Termine nach ${ziel} geschrieben.`);
    console.log("  Übernehmen: npm run abfall:import");
    console.log("");
    return 0;
  } catch (error) {
    console.error(`Abruf fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

const calledDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (calledDirectly) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
