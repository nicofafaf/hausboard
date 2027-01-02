import fs from "node:fs";
import path from "node:path";

/**
 * W32 P4: Hydrationsmatrix fuer die Sprachmarke.
 * Drei Verzoegerungsstufen (600/1200/1800 ms je JS-Chunk) auf drei Seiten;
 * je Seite sind englische Begriffe (muessen sichtbar sein) und verbotene
 * deutsche Begriffe (duerfen nicht sichtbar sein) fest dokumentiert.
 */
export const HYDRATION_DELAYS_MS = [600, 1200, 1800];

export const SPRACHMARKE_FAELLE = [
  {
    route: "/",
    erwartet: ["Today", "Control TV", "Game night today"],
    verboten: ["Heute", "Bereiche", "Zuhause"],
  },
  {
    route: "/einkauf",
    erwartet: ["What is missing?", "SHOPPING", "Add", "Costs"],
    verboten: ["Was fehlt?", "Einkaufsliste", "TV steuern", "Heute", "SONSTIGES"],
  },
  {
    route: "/personen",
    erwartet: ["People", "Create person", "Role", "Save"],
    verboten: ["Personen", "Person anlegen", "Rolle", "Speichern", "Löschen", "Tage"],
  },
  // W33 P4: drei weitere Routen der Matrix.
  {
    route: "/mehr",
    erwartet: ["More", "The plan", "Shopping list", "Dates"],
    verboten: ["Mehr", "Der Plan", "Einkaufsliste", "Termine", "Einrichten"],
  },
  {
    route: "/ausgaben",
    erwartet: ["Costs", "What did it cost?", "Totals", "Months"],
    verboten: ["Ausgaben", "Was hat es gekostet?", "Summen", "Monate"],
  },
  {
    route: "/tv",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
  // W34 P4: zwei weitere Routen; insgesamt 8 Routen x 3 Delays = 24 Faelle.
  {
    route: "/einstellungen",
    erwartet: ["Settings", "Household", "People", "Language", "Data"],
    verboten: ["Einstellungen", "Haushalt", "Personen", "Sprache", "Daten", "Benachrichtigungen"],
  },
  {
    route: "/tv/koppeln",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
  // W35 P4: /tv/buehne mit denselben Begriffen wie /tv.
  {
    route: "/tv/buehne",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
  // W36 P4: /tv/uebersicht mit denselben Begriffen wie /tv.
  {
    route: "/tv/uebersicht",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
  // W37 P4: /tv/einkauf und /tv/budget mit denselben Begriffen wie /tv; insgesamt 12 Routen x 3 Delays = 36 Faelle.
  {
    route: "/tv/einkauf",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
  {
    route: "/tv/budget",
    erwartet: ["Open on the television", "The TV view is built for the large screen", "Control it on the phone"],
    verboten: ["Am Fernseher öffnen", "Die TV-Ansicht", "Fernbedienung"],
  },
];

/**
 * W37 P4: Lastprofil in Stufen 0/2/4/8/12/16/20/24 eigene Burner. Die 12 Routen
 * werden als zusammenhaengende Bloecke verteilt: Stufen 0/2/4/8 je 2 Routen (6 Faelle),
 * Stufen 12/16/20/24 je 1 Route (3 Faelle: /tv/buehne, /tv/uebersicht, /tv/einkauf,
 * /tv/budget); die Routen sind ueber die Stufen disjunkt. Zeitbudget 360 s.
 */
export const HYDRATION_LAST_STUFEN = [0, 2, 4, 8, 12, 16, 20, 24];
// W39 P4: optionaler Schwerlastlauf mit Stufe 32 auf vier TV-Routen (12 Faelle).
export const HYDRATION_SCHWERLAST_STUFE = 32;
export const HYDRATION_SCHWERLAST_ROUTEN = ["/tv/einkauf", "/tv/budget", "/tv/buehne", "/tv/uebersicht"];

export const HYDRATION_LASTPROFIL = {
  eigeneBurner: 4,
  stufen: HYDRATION_LAST_STUFEN,
  beschreibung: "Laststufen 0/2/4/8/12/16/20/24 eigene Burner (yes, HAUSBOARD_BURNER=1, Prozessgruppe je Burner), Zeitbudget 360 s; optionaler Schwerlastlauf Stufe 32 mit vier TV-Routen",
  maxLaufzeitS: 360,
  zeitbudgetS: 360,
  schwerlast: {
    stufe: HYDRATION_SCHWERLAST_STUFE,
    routen: HYDRATION_SCHWERLAST_ROUTEN,
    faelle: HYDRATION_SCHWERLAST_ROUTEN.length * HYDRATION_DELAYS_MS.length,
    delaysMs: HYDRATION_DELAYS_MS,
    beschreibung:
      "Optionaler Schwerlastlauf mit Stufe 32 eigenen Burnern auf /tv/einkauf, /tv/budget, /tv/buehne und /tv/uebersicht (3 Delays = 12 Faelle), nur per W8_P1_SCHWERLAST=1.",
  },
};

export function hydrationFaelle() {
  const out = [];
  for (const delayMs of HYDRATION_DELAYS_MS) {
    for (const fall of SPRACHMARKE_FAELLE) {
      out.push({ ...fall, delayMs, key: `${fall.route}@${delayMs}ms` });
    }
  }
  return out;
}

/** W39 P4: Schwerlastfaelle Stufe 32 auf den vier TV-Routen. */
export function hydrationSchwerlastFaelle() {
  const faelle = [];
  for (const delayMs of HYDRATION_DELAYS_MS) {
    for (const fall of SPRACHMARKE_FAELLE) {
      if (!HYDRATION_SCHWERLAST_ROUTEN.includes(fall.route)) continue;
      faelle.push({ ...fall, delayMs, key: `${fall.route}@${delayMs}ms` });
    }
  }
  return faelle;
}

/** W38 P4: Harte Laufzeitbremse: Budget ueberschritten, sobald Dauer > Budget. */
export function hydrationBudgetUeberschritten(budgetMs, dauerMs) {
  const budget = Number(budgetMs);
  const dauer = Number(dauerMs);
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isFinite(dauer)) return false;
  return dauer > budget;
}

/** W38 P4: Teilbericht fuer einen (abgebrochenen) Hydrationslauf. */
export function hydrationTeilbericht({ faelle = [], pfade = {}, stufen = [], dauerS = 0, budgetS = 0, abgebrochen = false } = {}) {
  const liste = Array.isArray(faelle) ? faelle : [];
  const pfadMap = pfade && typeof pfade === "object" ? pfade : {};
  const geprueft = liste.filter((f) => f && Object.prototype.hasOwnProperty.call(pfadMap, f.key));
  const offen = liste.filter((f) => !f || !Object.prototype.hasOwnProperty.call(pfadMap, f.key));
  const offeneRouten = [...new Set(offen.map((f) => f?.route).filter(Boolean))];
  return {
    budgetUeberschritten: hydrationBudgetUeberschritten(Number(budgetS) * 1000, Number(dauerS) * 1000),
    abgebrochen: Boolean(abgebrochen),
    dauerS: Number(dauerS),
    budgetS: Number(budgetS),
    faelleGesamt: liste.length,
    faelleGeprueft: geprueft.length,
    faelleOk: geprueft.filter((f) => pfadMap[f.key]?.ok === true).length,
    faelleOffen: offen.length,
    offeneRouten,
    stufenGesamt: Array.isArray(stufen) ? stufen.length : 0,
    stufenGeprueft: Array.isArray(stufen) ? stufen.length : 0,
    stufen: Array.isArray(stufen) ? stufen : [],
  };
}

/** W39 P4: Teilbericht atomar in uebersicht.json uebernehmen (bestehende Felder bleiben). */
export function hydrationTeilberichtInUebersicht(uebersichtDatei, teilbericht, meta = {}) {
  let uebersicht = {};
  try {
    const roh = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
    if (roh && typeof roh === "object" && !Array.isArray(roh)) uebersicht = roh;
  } catch {
    uebersicht = {};
  }
  const eintrag = {
    ...(teilbericht && typeof teilbericht === "object" ? teilbericht : {}),
    budgetS: meta.budgetS ?? teilbericht?.budgetS ?? null,
    dauerS: meta.dauerS ?? teilbericht?.dauerS ?? null,
    abgebrochen: meta.abgebrochen ?? Boolean(teilbericht?.abgebrochen),
    schwerlast: Boolean(meta.schwerlast ?? false),
    buildId: meta.buildId ?? null,
    zeit: meta.zeit ?? new Date().toISOString(),
    quelle: meta.quelle ?? "w8-p1",
  };
  uebersicht.hydrationTeilbericht = eintrag;
  fs.mkdirSync(path.dirname(uebersichtDatei), { recursive: true });
  const tmp = `${uebersichtDatei}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(uebersicht, null, 2));
  fs.renameSync(tmp, uebersichtDatei);
  return eintrag;
}

/** W39 P4: Teilbericht aus dem w8-p1-Ergebnis lesen, wenn das Budget abgebrochen hat. */
export function hydrationTeilberichtAusErgebnis(datei, optionen = {}) {
  try {
    const d = JSON.parse(fs.readFileSync(datei, "utf8"));
    const s = d?.sprachmarke;
    if (!s || (!s.budgetUeberschritten && !s.abgebrochen)) return null;
    return {
      ...(s.teilbericht && typeof s.teilbericht === "object" ? s.teilbericht : {}),
      budgetS: s.budgetS ?? null,
      dauerS: s.dauerS ?? null,
      abgebrochen: true,
      schwerlast: Boolean(s.schwerlast),
      buildId: optionen.buildId ?? null,
      zeit: d.generatedAt ?? null,
      quelle: "w10-p1-ergebnis",
    };
  } catch {
    return null;
  }
}

/** W35 P4/W39 P4: Faelle einer Laststufe; die Routen sind als zusammenhaengende Bloecke disjunkt; Stufe 32 ist der Schwerlastlauf. */
export function hydrationFaelleFuerStufe(eigeneBurner) {
  const stufe = Number(eigeneBurner) || 0;
  if (stufe === HYDRATION_SCHWERLAST_STUFE) {
    return {
      eigeneBurner: HYDRATION_SCHWERLAST_STUFE,
      routen: [...HYDRATION_SCHWERLAST_ROUTEN],
      faelle: hydrationSchwerlastFaelle(),
      schwerlast: true,
    };
  }
  const gefunden = HYDRATION_LAST_STUFEN.indexOf(stufe);
  const index = gefunden >= 0 ? gefunden : 0;
  const anzahlStufen = HYDRATION_LAST_STUFEN.length;
  const proStufe = Math.floor(SPRACHMARKE_FAELLE.length / anzahlStufen);
  const rest = SPRACHMARKE_FAELLE.length % anzahlStufen;
  let start = 0;
  for (let i = 0; i < index; i += 1) start += proStufe + (i < rest ? 1 : 0);
  const anzahl = proStufe + (index < rest ? 1 : 0);
  const routen = SPRACHMARKE_FAELLE.slice(start, start + anzahl).map((f) => f.route);
  const faelle = [];
  for (const delayMs of HYDRATION_DELAYS_MS) {
    for (const fall of SPRACHMARKE_FAELLE) {
      if (!routen.includes(fall.route)) continue;
      faelle.push({ ...fall, delayMs, key: `${fall.route}@${delayMs}ms` });
    }
  }
  return { eigeneBurner: stufe, routen, faelle, schwerlast: false };
}

/** Mindestwartezeit, damit die Marke nicht vor der verzoegerten Hydration erscheint. */
export function hydrationWarteMindestMs(delayMs) {
  const d = Number(delayMs) || 0;
  return Math.max(300, Math.round(d * 0.6));
}
