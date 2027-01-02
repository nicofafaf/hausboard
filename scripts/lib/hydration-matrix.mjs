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

/** W40 P2: Schema und Helfer fuer den Verlauf der Hydrations-Schwerlastlaeufe. */
export const HYDRATION_SCHWERLAST_VERLAUF_SCHEMA_VERSION = 1;

export function hydrationSchwerlastEintrag(ergebnis, optionen = {}) {
  const s = ergebnis?.sprachmarke && typeof ergebnis.sprachmarke === "object" ? ergebnis.sprachmarke : (ergebnis ?? {});
  const tb = s?.teilbericht && typeof s.teilbericht === "object" ? s.teilbericht : {};
  const stufen = Array.isArray(tb?.stufen) ? tb.stufen : [];
  const stufe = stufen.find((x) => Number(x?.eigeneBurner) === HYDRATION_SCHWERLAST_STUFE) ?? stufen[0] ?? {};
  const routen = Array.isArray(stufe.routen) && stufe.routen.length > 0 ? [...stufe.routen] : [...HYDRATION_SCHWERLAST_ROUTEN];
  const zahl = (wert) => {
    const n = Number(wert);
    return Number.isFinite(n) ? n : null;
  };
  const faelleGesamt = zahl(tb?.faelleGesamt) ?? zahl(stufe?.faelle) ?? routen.length * HYDRATION_DELAYS_MS.length;
  const faelleOk = zahl(tb?.faelleOk) ?? 0;
  const speicher = s?.speicher && typeof s.speicher === "object" ? s.speicher : {};
  const pfade = s?.pfade && typeof s.pfade === "object" ? s.pfade : {};
  const retriesAusPfaden = Object.values(pfade).reduce((summe, eintrag) => {
    const versuche = Number(eintrag?.versuche);
    return summe + (Number.isFinite(versuche) && versuche > 1 ? versuche - 1 : 0);
  }, 0);
  return {
    zeit: ergebnis?.generatedAt ?? optionen?.zeit ?? new Date().toISOString(),
    ok: Boolean(s?.ok),
    dauerS: zahl(s?.dauerS),
    budgetS: zahl(s?.budgetS),
    stufe: Number.isFinite(Number(stufe.eigeneBurner)) ? Number(stufe.eigeneBurner) : HYDRATION_SCHWERLAST_STUFE,
    routen,
    faelleGesamt,
    faelleOk,
    fehlerquote: faelleGesamt > 0 ? Math.round(((faelleGesamt - faelleOk) / faelleGesamt) * 10000) / 10000 : null,
    retries: zahl(s?.retries) ?? zahl(tb?.retries) ?? retriesAusPfaden,
    heapSpitzeBytes: zahl(speicher?.heapSpitzeBytes ?? s?.heapSpitzeBytes),
    rssSpitzeBytes: zahl(speicher?.rssSpitzeBytes ?? s?.rssSpitzeBytes),
    lastWaehrend: zahl(stufe?.lastWaehrend),
    lastNachher: zahl(stufe?.lastNachher),
    buildId: optionen?.buildId ?? ergebnis?.buildId ?? null,
  };
}

function schwerlastTrendWert(laeufe, feld, aenderungFeld, mittelFeld, letzterFeld, vorherFeld) {
  const werte = laeufe.map((l) => Number(l?.[feld])).filter(Number.isFinite);
  if (werte.length === 0) {
    return { richtung: "zu-wenig-daten", [aenderungFeld]: null, [mittelFeld]: null, [letzterFeld]: null, [vorherFeld]: null };
  }
  const mittel = Math.round((werte.reduce((a, b) => a + b, 0) / werte.length) * 100) / 100;
  if (werte.length < 2) {
    return { richtung: "zu-wenig-daten", [aenderungFeld]: null, [mittelFeld]: mittel, [letzterFeld]: werte.at(-1), [vorherFeld]: null };
  }
  const letzter = werte.at(-1);
  const vorher = werte.at(-2);
  const aenderung = Math.round((letzter - vorher) * 100) / 100;
  return {
    richtung: aenderung > 0 ? "steigend" : aenderung < 0 ? "fallend" : "gleich",
    [aenderungFeld]: aenderung,
    [mittelFeld]: mittel,
    [letzterFeld]: letzter,
    [vorherFeld]: vorher,
  };
}

/** W40 P2: Schwerlastlauf-Verlauf atomar speichern und Dauer/Last trenden. */
export function schreibeHydrationSchwerlastVerlauf(datei, eintrag, optionen = {}) {
  let vorhanden = { laeufe: [] };
  try {
    const alt = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(alt?.laeufe)) vorhanden = alt;
  } catch {
    vorhanden = { laeufe: [] };
  }
  const maxLaeufe = Math.max(1, Math.floor(Number(optionen?.maxLaeufe) || 20));
  const laeufe = [...vorhanden.laeufe, {
    zeit: eintrag?.zeit ?? new Date().toISOString(),
    ok: Boolean(eintrag?.ok),
    dauerS: Number.isFinite(Number(eintrag?.dauerS)) ? Number(eintrag.dauerS) : null,
    budgetS: Number.isFinite(Number(eintrag?.budgetS)) ? Number(eintrag.budgetS) : null,
    stufe: Number.isFinite(Number(eintrag?.stufe)) ? Number(eintrag.stufe) : HYDRATION_SCHWERLAST_STUFE,
    routen: Array.isArray(eintrag?.routen) ? [...eintrag.routen] : [...HYDRATION_SCHWERLAST_ROUTEN],
    faelleGesamt: Number.isFinite(Number(eintrag?.faelleGesamt)) ? Number(eintrag.faelleGesamt) : null,
    faelleOk: Number.isFinite(Number(eintrag?.faelleOk)) ? Number(eintrag.faelleOk) : null,
    fehlerquote: Number.isFinite(Number(eintrag?.fehlerquote)) ? Number(eintrag.fehlerquote) : null,
    retries: Number.isFinite(Number(eintrag?.retries)) ? Number(eintrag.retries) : 0,
    heapSpitzeBytes: Number.isFinite(Number(eintrag?.heapSpitzeBytes)) ? Number(eintrag.heapSpitzeBytes) : null,
    rssSpitzeBytes: Number.isFinite(Number(eintrag?.rssSpitzeBytes)) ? Number(eintrag.rssSpitzeBytes) : null,
    lastWaehrend: Number.isFinite(Number(eintrag?.lastWaehrend)) ? Number(eintrag.lastWaehrend) : null,
    lastNachher: Number.isFinite(Number(eintrag?.lastNachher)) ? Number(eintrag.lastNachher) : null,
    buildId: eintrag?.buildId ?? null,
  }].slice(-maxLaeufe);
  const aktuell = laeufe.at(-1) ?? null;
  const trend = {
    dauer: schwerlastTrendWert(laeufe, "dauerS", "aenderungS", "mittelS", "letzterS", "vorherS"),
    lastWaehrend: schwerlastTrendWert(laeufe, "lastWaehrend", "aenderung", "mittel", "letzter", "vorher"),
    lastNachher: schwerlastTrendWert(laeufe, "lastNachher", "aenderung", "mittel", "letzter", "vorher"),
  };
  const warnungen = [];
  if (trend.dauer.richtung === "steigend") {
    warnungen.push(`Dauer steigt: +${trend.dauer.aenderungS} s (letzter ${trend.dauer.letzterS} s, vorher ${trend.dauer.vorherS} s)`);
  }
  if (trend.lastWaehrend.richtung === "steigend") {
    warnungen.push(`Last waehrend steigt: +${trend.lastWaehrend.aenderung} (letzter ${trend.lastWaehrend.letzter}, vorher ${trend.lastWaehrend.vorher})`);
  }
  if (trend.lastNachher.richtung === "steigend") {
    warnungen.push(`Last nachher steigt: +${trend.lastNachher.aenderung} (letzter ${trend.lastNachher.letzter}, vorher ${trend.lastNachher.vorher})`);
  }
  const verlauf = {
    schemaVersion: HYDRATION_SCHWERLAST_VERLAUF_SCHEMA_VERSION,
    laeufe,
    aktuell,
    trend,
    warnungen,
    warnung: warnungen.length > 0 ? warnungen.join("; ") : null,
  };
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis: "W40 P2: Verlauf der optionalen Hydrations-Schwerlastlaeufe (Stufe 32, vier TV-Routen) mit Dauer- und Lasttrend.",
        ...verlauf,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return { datei, verlauf };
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
