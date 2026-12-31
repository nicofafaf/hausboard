/**
 * NULLSTUNDE – reine Zustandsmaschine. Alle Übergänge sind synchron und
 * deterministisch (Zufall kommt als Parameter). Geheimnisse (Code, Rollen,
 * Hinweise, Aufträge, Ziffern) verlassen den Raum nur über getClientView und
 * nur an den Besitzer; der TV sieht sie erst im Protokoll.
 */
import {
  AUFTRAEGE,
  auftragErfuellt,
  erfuelltAlle,
  erzeugeCode,
  erzeugeHinweise,
  zaehleLoesungen,
  zieheAuftraege,
  type AuftragFakten,
} from "./hinweise";
import {
  NULLSTUNDE_AKTIONEN_MAX,
  NULLSTUNDE_DOSSIER_MS,
  NULLSTUNDE_EREIGNISSE_MAX,
  NULLSTUNDE_LOCKDOWN_VOTE_MS,
  NULLSTUNDE_LOCKDOWNS_PRO_SPIELER,
  NULLSTUNDE_MAX_PLAYERS,
  NULLSTUNDE_MIN_PLAYERS,
  NULLSTUNDE_REGELN,
  NULLSTUNDE_RICHTIG_BONUS_MS,
  NULLSTUNDE_ROOM_TTL_MS,
  NULLSTUNDE_SCHLUCK,
  NULLSTUNDE_TRINK_CAP_PER_ROUND,
  NULLSTUNDE_VERBINDUNG_MS,
  NULLSTUNDE_ZUGRIFF_MS,
  saboteurAnzahl,
  type NullstundeAkteur,
  type NullstundeAktion,
  type NullstundeHandSicht,
  type NullstundeLockdownErgebnis,
  type NullstundeLockdownProtokoll,
  type NullstundePhase,
  type NullstundeProtokoll,
  type NullstundeRaum,
  type NullstundeRolle,
  type NullstundeSettings,
  type NullstundeSicht,
  type NullstundeSpieler,
  type NullstundeTvSicht,
  type NullstundeWirkung,
  type RundenAusgang,
  type RundenGrund,
  type TrinkGrund,
} from "./types";

type Zufall = () => number;

export interface AktionsErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  raum: NullstundeRaum;
}

const OK = 200;
const KONFLIKT = 409;
const VERBOTEN = 403;
const UNGUELTIG = 400;

// ---------------------------------------------------------------------------
// Raum und Beitritt
// ---------------------------------------------------------------------------

export function createRoom(code: string, tvId: string, now: number): NullstundeRaum {
  return {
    version: 1,
    code,
    tvId,
    revision: 0,
    status: "LOBBY",
    settings: { schwierigkeit: "STANDARD", edition: "STANDARD", tarnHinweis: true },
    createdAt: now,
    updatedAt: now,
    ablaufAt: now + NULLSTUNDE_ROOM_TTL_MS,
    spieler: [],
    runde: 0,
    phase: null,
    phaseEndetAt: 0,
    tresorStartAt: 0,
    deadlineAt: 0,
    eingefrorenRestMs: 0,
    geheim: null,
    zylinderAnzahl: NULLSTUNDE_REGELN.STANDARD.zylinder,
    zylinderAufgedeckt: 0,
    aufgedeckt: Array.from({ length: NULLSTUNDE_REGELN.STANDARD.zylinder }, () => null),
    sicherungen: 0,
    sicherungenMax: NULLSTUNDE_REGELN.STANDARD.sicherungen,
    zugriff: null,
    eingaben: [],
    naechsteEingabeNr: 0,
    lockdown: null,
    lockdowns: [],
    trinkPosten: [],
    bonusMs: 0,
    hinweisWeitergaben: [],
    letzteEreignisse: [],
    naechsteEreignisNr: 0,
    protokoll: null,
    verarbeiteteAktionen: {},
    aktionsReihenfolge: [],
  };
}

function kopiere(raum: NullstundeRaum): NullstundeRaum {
  return JSON.parse(JSON.stringify(raum)) as NullstundeRaum;
}

export interface Beitritt {
  ok: boolean;
  fehler: string | null;
  grund?: "VOLL" | "LAEUFT";
  name?: string;
}

/**
 * Beitritt in der Lobby. Wer schon dabei ist, kommt per Reconnect zurück.
 * Nach dem Start sind nur bestehende Spieler zugelassen.
 */
export function addPlayer(
  raum: NullstundeRaum,
  spieler: { id: string; name: string; istGast: boolean },
  now: number,
): Beitritt {
  const vorhanden = raum.spieler.find((s) => s.id === spieler.id);
  if (vorhanden) {
    vorhanden.verbunden = true;
    vorhanden.letzteAktionAm = now;
    if (raum.status === "LOBBY" && spieler.name) vorhanden.name = spieler.name;
    raum.updatedAt = now;
    raum.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
    raum.revision += 1;
    return { ok: true, fehler: null, name: vorhanden.name };
  }
  if (raum.status !== "LOBBY") {
    return { ok: false, fehler: "Die Runde läuft bereits.", grund: "LAEUFT" };
  }
  if (raum.spieler.length >= NULLSTUNDE_MAX_PLAYERS) {
    return { ok: false, fehler: "Die Lobby ist voll.", grund: "VOLL" };
  }
  const sitz = raum.spieler.reduce((max, s) => Math.max(max, s.sitz), -1) + 1;
  raum.spieler.push({
    id: spieler.id,
    name: spieler.name,
    sitz,
    istGast: spieler.istGast,
    verbunden: true,
    letzteAktionAm: now,
    rolle: "LOYALIST",
    hinweise: [],
    auftragId: null,
    auftragErfuellt: null,
    gesperrt: false,
    lockdownsUebrig: 0,
    schluckeGesamt: 0,
    schluckeRunde: 0,
  });
  raum.updatedAt = now;
  raum.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
  raum.revision += 1;
  return { ok: true, fehler: null, name: spieler.name };
}

/** Vor dem Start verlässt die Person die Lobby; danach bleibt ihr Sitz. */
export function removePlayerBeforeStart(raum: NullstundeRaum, spielerId: string, now: number): boolean {
  if (raum.status !== "LOBBY") return false;
  const index = raum.spieler.findIndex((s) => s.id === spielerId);
  if (index < 0) return false;
  raum.spieler.splice(index, 1);
  raum.updatedAt = now;
  raum.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
  raum.revision += 1;
  return true;
}

// ---------------------------------------------------------------------------
// Ereignisse und Trink-Buchung
// ---------------------------------------------------------------------------

type EreignisArt = NullstundeRaum["letzteEreignisse"][number]["art"];

function ereignis(
  raum: NullstundeRaum,
  art: EreignisArt,
  bei: number,
  text: string,
  extra: { spielerId?: string; zylinder?: number } = {},
): void {
  raum.naechsteEreignisNr += 1;
  raum.letzteEreignisse.push({
    nr: raum.naechsteEreignisNr,
    art,
    bei,
    text,
    ...(extra.spielerId ? { spielerId: extra.spielerId } : {}),
    ...(extra.zylinder !== undefined ? { zylinder: extra.zylinder } : {}),
  });
  if (raum.letzteEreignisse.length > NULLSTUNDE_EREIGNISSE_MAX) {
    raum.letzteEreignisse.splice(0, raum.letzteEreignisse.length - NULLSTUNDE_EREIGNISSE_MAX);
  }
}

const TRINK_TEXT: Record<TrinkGrund, (menge: number) => string> = {
  FALSCHE_ZIFFER: (m) => `Falsche Ziffer: ${m} Schlucke`,
  ENTLARVTER_SABOTEUR: (m) => `Im Lockdown entlarvt: ${m} Schlucke`,
  SABOTEUR_SIEG: (m) => `Saboteur-Sieg: ${m} Schlucke`,
  FALSCH_GESTIMMT: (m) => `Falsch gestimmt: ${m} Schlucke`,
};

function trinke(
  raum: NullstundeRaum,
  spieler: NullstundeSpieler,
  menge: number,
  grund: TrinkGrund,
  bei: number,
): void {
  if (raum.settings.edition !== "TRINK") return;
  const frei = Math.max(0, NULLSTUNDE_TRINK_CAP_PER_ROUND - spieler.schluckeRunde);
  const gebucht = Math.min(frei, menge);
  const gedeckelt = menge - gebucht;
  spieler.schluckeRunde += gebucht;
  spieler.schluckeGesamt += gebucht;
  raum.trinkPosten.push({
    spielerId: spieler.id,
    grund,
    menge,
    gedeckelt,
    bei,
    text: TRINK_TEXT[grund](menge),
  });
}

// ---------------------------------------------------------------------------
// Rundenstart und -ende
// ---------------------------------------------------------------------------

function starteRunde(raum: NullstundeRaum, now: number, rng: Zufall, nochmal: boolean): void {
  const regeln = NULLSTUNDE_REGELN[raum.settings.schwierigkeit];
  const anzahl = raum.spieler.length;
  raum.runde = nochmal ? raum.runde + 1 : 1;
  raum.status = "RUNNING";
  raum.zylinderAnzahl = regeln.zylinder;
  raum.sicherungenMax = regeln.sicherungen;
  raum.sicherungen = regeln.sicherungen;
  raum.aufgedeckt = Array.from({ length: regeln.zylinder }, () => null);
  raum.zylinderAufgedeckt = 0;
  raum.zugriff = null;
  raum.eingaben = [];
  raum.naechsteEingabeNr = 0;
  raum.lockdown = null;
  raum.lockdowns = [];
  raum.trinkPosten = [];
  raum.bonusMs = 0;
  raum.hinweisWeitergaben = [];
  raum.protokoll = null;
  raum.eingefrorenRestMs = 0;
  raum.tresorStartAt = 0;
  raum.deadlineAt = 0;

  // Rollen mischen: die ersten k Sitze in der Mischung werden Saboteure.
  const k = Math.min(saboteurAnzahl(anzahl), anzahl - 1);
  const reihenfolge = raum.spieler.map((_, i) => i);
  for (let i = reihenfolge.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [reihenfolge[i], reihenfolge[j]] = [reihenfolge[j], reihenfolge[i]];
  }
  const saboteurIndizes = new Set(reihenfolge.slice(0, k));

  // Code, Hinweise, Aufträge – mit Backtracking-Prüfung vor dem Start.
  let hinweisErgebnis: ReturnType<typeof erzeugeHinweise> | null = null;
  let code: number[] | null = null;
  for (let versuch = 0; versuch < 30 && !hinweisErgebnis; versuch += 1) {
    const kandidat = erzeugeCode(regeln.zylinder, rng);
    const loyalisten = raum.spieler.filter((_, i) => !saboteurIndizes.has(i)).map((s) => s.id);
    try {
      const ergebnis = erzeugeHinweise({
        code: kandidat,
        loyalisten,
        schwierigkeit: raum.settings.schwierigkeit,
        rng,
      });
      const regelnDerHinweise = ergebnis.hinweise.map((h) => h.regel);
      if (
        ergebnis.anzahlLoesungen === 1 &&
        erfuelltAlle(regelnDerHinweise, kandidat) &&
        zaehleLoesungen(regelnDerHinweise, regeln.zylinder, 2).anzahl === 1
      ) {
        hinweisErgebnis = ergebnis;
        code = kandidat;
      }
    } catch {
      // Unbrauchbare Ziehung: neu mischen.
    }
  }
  if (!hinweisErgebnis || !code) throw new Error("Kein eindeutiger Hinweissatz gefunden.");
  const auftraege = zieheAuftraege(k, rng);

  raum.spieler.forEach((spieler, index) => {
    if (saboteurIndizes.has(index)) {
      spieler.rolle = "SABOTEUR";
      spieler.hinweise = [];
      spieler.auftragId = auftraege.shift() ?? "SABOTEUR_SIEG";
    } else {
      spieler.rolle = "LOYALIST";
      spieler.hinweise = hinweisErgebnis!.verteilung[spieler.id] ?? [];
      spieler.auftragId = null;
    }
    spieler.auftragErfuellt = null;
    spieler.gesperrt = false;
    spieler.lockdownsUebrig = regeln.lockdownsProSpieler;
    spieler.schluckeRunde = 0;
  });

  raum.geheim = code;
  raum.phase = "DOSSIER_DEAL";
  raum.phaseEndetAt = now + NULLSTUNDE_DOSSIER_MS;
  raum.letzteEreignisse = [];
  ereignis(
    raum,
    "DOSSIER",
    now,
    nochmal ? "Neue Runde. Neue Rollen, neuer Code. Dossiers werden verteilt." : "Die Dossiers werden verteilt.",
  );
  raum.updatedAt = now;
  raum.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
}

function faktenFuer(
  raum: NullstundeRaum,
  spieler: NullstundeSpieler,
  ausgang: RundenAusgang,
  grund: RundenGrund,
  dauerMs: number,
): AuftragFakten {
  const eigene = raum.eingaben.filter((e) => e.spielerId === spieler.id);
  const entlarvt = raum.lockdowns.some(
    (l) => l.ergebnis.art === "ENTLARVT" && l.ergebnis.zielId === spieler.id,
  );
  const gesperrteUnschuldige = raum.spieler.filter((s) => s.gesperrt && s.rolle === "LOYALIST").length;
  const eigenerLockdownSperrteUnschuldigen = raum.lockdowns.some(
    (l) => l.ausgeloestVon === spieler.id && l.ergebnis.art === "GESPERRT",
  );
  const stimmenGegenAndere = raum.lockdowns
    .flatMap((l) => l.stimmen)
    .filter((s) => s.waehlerId === spieler.id && s.zielId !== spieler.id).length;
  const letzte = raum.eingaben[raum.eingaben.length - 1];
  return {
    ausgang,
    grund,
    sicherungenVerbraucht: raum.sicherungenMax - raum.sicherungen,
    eigeneFalsch: eigene.filter((e) => !e.richtig).length,
    eigeneRichtig: eigene.filter((e) => e.richtig).length,
    eigeneEingaben: eigene.length,
    entlarvt,
    gesperrteUnschuldige,
    eigenerLockdownSperrteUnschuldigen,
    stimmenGegenAndere,
    letzteFalscheExplodierte:
      grund === "TRESOR_EXPLODIERT" && Boolean(letzte) && !letzte.richtig && letzte.spielerId === spieler.id,
    dauerMs,
  };
}

function beendeRunde(
  raum: NullstundeRaum,
  ausgang: RundenAusgang,
  grund: RundenGrund,
  now: number,
): void {
  if (raum.status === "ENDE") return;
  raum.status = "ENDE";
  raum.phase = "PROTOKOLL_REVEAL";
  raum.phaseEndetAt = now;
  raum.zugriff = null;

  if (ausgang === "SABOTEUR_SIEG") {
    for (const spieler of raum.spieler) {
      if (spieler.rolle === "LOYALIST") {
        trinke(raum, spieler, NULLSTUNDE_SCHLUCK.saboteurSieg, "SABOTEUR_SIEG", now);
      }
    }
    ereignis(raum, "NIEDERLAGE", now, "Der Tresor bleibt zu. Saboteur-Sieg.");
  } else if (grund === "TRESOR_OFFEN") {
    ereignis(raum, "SIEG", now, "Der Tresor ist offen. Loyalisten-Sieg.");
  } else {
    ereignis(raum, "SIEG", now, "Der Saboteur ist entlarvt. Loyalisten-Sieg.");
  }

  const dauerMs = raum.tresorStartAt > 0 ? Math.max(0, now - raum.tresorStartAt) : 0;
  const geordnet = [...raum.spieler].sort((a, b) => a.sitz - b.sitz);

  const rollen: NullstundeProtokoll["rollen"] = geordnet.map((spieler) => {
    let erfuellt: boolean | null = null;
    if (spieler.rolle === "SABOTEUR" && spieler.auftragId) {
      erfuellt = auftragErfuellt(spieler.auftragId, faktenFuer(raum, spieler, ausgang, grund, dauerMs));
    }
    spieler.auftragErfuellt = erfuellt;
    const auftrag = spieler.auftragId ? AUFTRAEGE[spieler.auftragId] : null;
    return {
      spielerId: spieler.id,
      name: spieler.name,
      rolle: spieler.rolle,
      auftragId: spieler.auftragId,
      auftragText: auftrag?.text ?? null,
      auftragErfuellt: erfuellt,
      hinweise: spieler.hinweise.map((h) => h.text),
      schluckeRunde: spieler.schluckeRunde,
      schluckeGesamt: spieler.schluckeGesamt,
    };
  });

  const trink: NullstundeProtokoll["trink"] =
    raum.settings.edition === "TRINK"
      ? geordnet.map((spieler) => ({
          spielerId: spieler.id,
          name: spieler.name,
          posten: raum.trinkPosten
            .filter((p) => p.spielerId === spieler.id)
            .map((p) => ({ grund: p.grund, menge: p.menge, gedeckelt: p.gedeckelt, text: p.text })),
          summe: spieler.schluckeRunde,
          gesamt: spieler.schluckeGesamt,
        }))
      : [];

  raum.protokoll = {
    code: [...(raum.geheim ?? [])],
    ausgang,
    grund,
    rollen,
    eingaben: [...raum.eingaben],
    lockdowns: [...raum.lockdowns],
    trink,
    gesperrt: geordnet.filter((s) => s.gesperrt).map((s) => s.name),
    bonusMs: raum.bonusMs,
    dauerMs,
    beendetAt: now,
  };
  raum.updatedAt = now;
  raum.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
}

// ---------------------------------------------------------------------------
// Tresor, Zugriff, Abstimmung
// ---------------------------------------------------------------------------

function starteTresor(raum: NullstundeRaum, now: number): void {
  const regeln = NULLSTUNDE_REGELN[raum.settings.schwierigkeit];
  raum.phase = "TRESOR_ACTIVE";
  raum.tresorStartAt = now;
  raum.deadlineAt = now + regeln.dauerMs;
  raum.phaseEndetAt = raum.deadlineAt;
  raum.zugriff = null;
  ereignis(raum, "START", now, "Der Tresor ist scharf. Übernehmt die Eingabe.");
  raum.updatedAt = now;
}

/** Strenge Mehrheit: mehr als die Hälfte der verbundenen Spieler. */
export function mehrheitNoetig(verbundene: number): number {
  return Math.floor(verbundene / 2) + 1;
}

function setzeTimerFort(raum: NullstundeRaum, now: number): void {
  raum.phase = "TRESOR_ACTIVE";
  raum.deadlineAt = now + raum.eingefrorenRestMs;
  raum.phaseEndetAt = raum.deadlineAt;
}

function schliesseLockdownAb(
  raum: NullstundeRaum,
  ergebnis: NullstundeLockdownErgebnis,
  now: number,
): void {
  const lockdown = raum.lockdown;
  if (!lockdown) return;
  lockdown.ergebnis = ergebnis;
  const nameVon = (id: string) => raum.spieler.find((s) => s.id === id)?.name ?? "Unbekannt";
  const protokoll: NullstundeLockdownProtokoll = {
    ausgeloestVon: lockdown.ausgeloestVon,
    ausgeloestVonName: nameVon(lockdown.ausgeloestVon),
    beginntAt: lockdown.beginntAt,
    endeAt: now,
    stimmen: lockdown.stimmen.map((s) => ({
      waehlerId: s.waehlerId,
      waehlerName: nameVon(s.waehlerId),
      zielId: s.zielId,
      zielName: nameVon(s.zielId),
    })),
    ergebnis,
  };
  raum.lockdowns.push(protokoll);

  if (ergebnis.art === "ENTLARVT") {
    const ziel = raum.spieler.find((s) => s.id === ergebnis.zielId);
    ereignis(raum, "LOCKDOWN_ENTLARVT", now, `${nameVon(ergebnis.zielId)} ist der Saboteur. Der Tresor öffnet sich.`);
    if (ziel) trinke(raum, ziel, NULLSTUNDE_SCHLUCK.entlarvterSaboteur, "ENTLARVTER_SABOTEUR", now);
    beendeRunde(raum, "LOYALISTEN_SIEG", "SABOTEUR_ENTLARVT", now);
    return;
  }

  if (ergebnis.art === "GESPERRT") {
    const ziel = raum.spieler.find((s) => s.id === ergebnis.zielId);
    if (ziel) ziel.gesperrt = true;
    ereignis(
      raum,
      "LOCKDOWN_GESPERRT",
      now,
      `${nameVon(ergebnis.zielId)} ist unschuldig und gibt diese Runde nicht mehr ein.`,
    );
    for (const stimme of lockdown.stimmen) {
      if (stimme.zielId !== ergebnis.zielId) continue;
      const waehler = raum.spieler.find((s) => s.id === stimme.waehlerId);
      if (waehler) trinke(raum, waehler, NULLSTUNDE_SCHLUCK.gesperrterUnschuldiger, "FALSCH_GESTIMMT", now);
    }
  } else if (ergebnis.art === "GLEICHSTAND") {
    ereignis(raum, "LOCKDOWN_GLEICHSTAND", now, "Gleichstand im Lockdown. Niemand wird gesperrt.");
  } else {
    ereignis(raum, "LOCKDOWN_OHNE_MEHRHEIT", now, "Keine Mehrheit im Lockdown. Niemand wird gesperrt.");
  }
  setzeTimerFort(raum, now);
  raum.updatedAt = now;
}

function werteAbstimmungAus(raum: NullstundeRaum, now: number): void {
  const lockdown = raum.lockdown;
  if (!lockdown || lockdown.ergebnis) return;
  const verbundene = raum.spieler.filter((s) => s.verbunden).length;
  const noetig = mehrheitNoetig(verbundene);
  const zaehlung = new Map<string, number>();
  for (const stimme of lockdown.stimmen) {
    zaehlung.set(stimme.zielId, (zaehlung.get(stimme.zielId) ?? 0) + 1);
  }
  let bester = "";
  let beste = 0;
  let zweite = 0;
  for (const [zielId, anzahl] of zaehlung) {
    if (anzahl > beste) {
      zweite = beste;
      beste = anzahl;
      bester = zielId;
    } else if (anzahl > zweite) {
      zweite = anzahl;
    }
  }
  if (beste >= noetig && bester) {
    const ziel = raum.spieler.find((s) => s.id === bester);
    if (ziel?.rolle === "SABOTEUR") {
      schliesseLockdownAb(raum, { art: "ENTLARVT", zielId: bester, ja: beste }, now);
    } else {
      schliesseLockdownAb(raum, { art: "GESPERRT", zielId: bester, ja: beste }, now);
    }
    return;
  }
  if (beste > 0 && beste === zweite) {
    schliesseLockdownAb(raum, { art: "GLEICHSTAND", ja: beste }, now);
  } else {
    schliesseLockdownAb(raum, { art: "KEINE_MEHRHEIT", ja: beste }, now);
  }
}

/** Haben alle verbundenen Spieler abgestimmt? Dann wird sofort ausgezählt. */
function alleHabenGewaehlt(raum: NullstundeRaum): boolean {
  const lockdown = raum.lockdown;
  if (!lockdown) return false;
  const verbundene = raum.spieler.filter((s) => s.verbunden);
  return verbundene.length > 0 && verbundene.every((s) => lockdown.stimmen.some((stimme) => stimme.waehlerId === s.id));
}

function hatMehrheit(raum: NullstundeRaum): boolean {
  const lockdown = raum.lockdown;
  if (!lockdown || lockdown.ergebnis) return false;
  const verbundene = raum.spieler.filter((s) => s.verbunden).length;
  const noetig = mehrheitNoetig(verbundene);
  const zaehlung = new Map<string, number>();
  for (const stimme of lockdown.stimmen) {
    zaehlung.set(stimme.zielId, (zaehlung.get(stimme.zielId) ?? 0) + 1);
  }
  for (const anzahl of zaehlung.values()) if (anzahl >= noetig) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Verbindungen und Hinweis-Weitergabe
// ---------------------------------------------------------------------------

function trenneStilleSpieler(raum: NullstundeRaum, now: number, anwesendId?: string): void {
  // Erster Durchgang: alle stillen Spieler als getrennt markieren. Erst danach
  // werden Hinweise weitergegeben, damit niemand an einen Spieler fällt, der
  // im selben Schritt ebenfalls gerade getrennt wird.
  const getrennt: NullstundeSpieler[] = [];
  for (const spieler of raum.spieler) {
    if (!spieler.verbunden) continue;
    if (spieler.id === anwesendId) continue;
    if (now - spieler.letzteAktionAm <= NULLSTUNDE_VERBINDUNG_MS) continue;
    spieler.verbunden = false;
    getrennt.push(spieler);
    ereignis(raum, "TRENNUNG", now, `${spieler.name} ist getrennt.`);
    if (raum.zugriff && raum.zugriff.spielerId === spieler.id) {
      raum.zugriff = null;
      ereignis(raum, "ZUGRIFF_ABGELAUFEN", now, "Der Zugriff ist wieder frei.");
    }
  }
  if (getrennt.length === 0) return;

  // Zweiter Durchgang: Hinweise getrennter Loyalisten still weitergeben.
  let hinweisGeaendert = false;
  for (const spieler of getrennt) {
    if (spieler.rolle !== "LOYALIST" || spieler.hinweise.length === 0) continue;
    const empfaenger = raum.spieler
      .filter((s) => s.verbunden && s.rolle === "LOYALIST" && s.id !== spieler.id)
      .sort((a, b) => a.hinweise.length - b.hinweise.length || a.sitz - b.sitz)[0];
    if (!empfaenger) continue;
    empfaenger.hinweise = [...empfaenger.hinweise, ...spieler.hinweise];
    raum.hinweisWeitergaben.push({ vonId: spieler.id, anId: empfaenger.id, bei: now });
    spieler.hinweise = [];
    hinweisGeaendert = true;
    // Nie Namen, nie Texte: der TV darf nicht erfahren, wer Loyalist ist.
    ereignis(raum, "HINWEIS_WEITER", now, "Ein Hinweis wurde intern weitergegeben.");
  }
  if (hinweisGeaendert) raum.updatedAt = now;
}

// ---------------------------------------------------------------------------
// Zeitfortschritt
// ---------------------------------------------------------------------------

/**
 * Lässt die Maschine bis `now` laufen: Dossier endet, Zugriffe verfallen,
 * Abstimmungen werden ausgezählt, Zeitablauf beendet die Runde. Reine Funktion;
 * gibt denselben Raum zurück, wenn nichts zu tun ist.
 */
export function advance(
  raum: NullstundeRaum,
  now: number,
  _rng: Zufall = Math.random,
  anwesendId?: string,
): NullstundeRaum {
  if (raum.status !== "RUNNING") return raum;
  let draft: NullstundeRaum | null = null;
  const sichere = (): NullstundeRaum => {
    if (!draft) draft = kopiere(raum);
    return draft;
  };

  // 1. Stille Spieler erkennen (Lebenszeichen ist jeder Sichtabruf).
  const brauchtTrennung = raum.spieler.some(
    (s) => s.verbunden && now - s.letzteAktionAm > NULLSTUNDE_VERBINDUNG_MS,
  );
  if (brauchtTrennung) {
    trenneStilleSpieler(sichere(), now, anwesendId);
  }

  const aktuell = draft ?? raum;
  if (aktuell.phase === "DOSSIER_DEAL" && now >= aktuell.phaseEndetAt) {
    starteTresor(sichere(), now);
  } else if (aktuell.phase === "TRESOR_ACTIVE") {
    if (aktuell.zugriff && now >= aktuell.zugriff.bis) {
      sichere().zugriff = null;
      ereignis(sichere(), "ZUGRIFF_ABGELAUFEN", now, "Der Zugriff ist abgelaufen.");
      sichere().updatedAt = now;
    }
    // Erst nach der Frist (now > deadline) gewinnt die Zeit. Eine Aktion mit
    // now == deadline wird noch angenommen („letzte Sicherung bei 0:00“).
    if (now > aktuell.deadlineAt) {
      beendeRunde(sichere(), "SABOTEUR_SIEG", "ZEIT_ABGELAUFEN", now);
    }
  } else if (aktuell.phase === "LOCKDOWN_VOTE" && now >= aktuell.phaseEndetAt) {
    werteAbstimmungAus(sichere(), now);
  }

  return draft ?? raum;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export function applyAction(
  raum: NullstundeRaum,
  akteur: NullstundeAkteur,
  aktion: NullstundeAktion,
  now: number,
  rng: Zufall = Math.random,
): AktionsErgebnis {
  const actionId = "actionId" in aktion && typeof aktion.actionId === "string" ? aktion.actionId : null;
  if (actionId && raum.verarbeiteteAktionen[actionId]) {
    const alt = raum.verarbeiteteAktionen[actionId];
    return { ok: alt.ok, code: alt.ok ? OK : KONFLIKT, fehler: alt.fehler, raum };
  }

  const quittung = (ergebnis: AktionsErgebnis): AktionsErgebnis => {
    if (!actionId) return ergebnis;
    const neu = kopiere(ergebnis.raum);
    neu.verarbeiteteAktionen[actionId] = { ok: ergebnis.ok, fehler: ergebnis.fehler };
    neu.aktionsReihenfolge.push(actionId);
    while (neu.aktionsReihenfolge.length > NULLSTUNDE_AKTIONEN_MAX) {
      const alt = neu.aktionsReihenfolge.shift();
      if (alt) delete neu.verarbeiteteAktionen[alt];
    }
    return { ...ergebnis, raum: neu };
  };

  const abgelehnt = (code: number, fehler: string): AktionsErgebnis =>
    quittung({ ok: false, code, fehler, raum });

  // --- TV-Aktionen -------------------------------------------------------
  if (akteur.art === "tv") {
    if (akteur.tvId !== raum.tvId) return abgelehnt(VERBOTEN, "Dieser Fernseher leitet die Runde nicht.");
    switch (aktion.type) {
      case "SET_SETTINGS": {
        if (raum.status !== "LOBBY") return abgelehnt(KONFLIKT, "Einstellungen gehen nur in der Lobby.");
        const schwierigkeit = aktion.schwierigkeit === "ESKALATION" ? "ESKALATION" : aktion.schwierigkeit === "STANDARD" ? "STANDARD" : null;
        const edition = aktion.edition === "TRINK" ? "TRINK" : aktion.edition === "STANDARD" ? "STANDARD" : null;
        if (!schwierigkeit || !edition) return abgelehnt(UNGUELTIG, "Unbekannte Einstellung.");
        const tarnHinweis =
          typeof aktion.tarnHinweis === "boolean" ? aktion.tarnHinweis : raum.settings.tarnHinweis !== false;
        const settings: NullstundeSettings = { schwierigkeit, edition, tarnHinweis };
        if (
          raum.settings.schwierigkeit === schwierigkeit &&
          raum.settings.edition === edition &&
          (raum.settings.tarnHinweis !== false) === tarnHinweis
        ) {
          return quittung({ ok: true, code: OK, fehler: null, raum });
        }
        const draft = kopiere(raum);
        draft.settings = settings;
        draft.updatedAt = now;
        draft.revision += 1;
        return quittung({ ok: true, code: OK, fehler: null, raum: draft });
      }
      case "START": {
        if (raum.status !== "LOBBY") return abgelehnt(KONFLIKT, "Die Runde läuft bereits.");
        if (raum.spieler.length < NULLSTUNDE_MIN_PLAYERS) {
          return abgelehnt(KONFLIKT, `Ihr braucht mindestens ${NULLSTUNDE_MIN_PLAYERS} Spieler.`);
        }
        if (raum.spieler.length > NULLSTUNDE_MAX_PLAYERS) {
          return abgelehnt(KONFLIKT, `Höchstens ${NULLSTUNDE_MAX_PLAYERS} Spieler.`);
        }
        const draft = kopiere(raum);
        starteRunde(draft, now, rng, false);
        draft.updatedAt = now;
        draft.revision += 1;
        return quittung({ ok: true, code: OK, fehler: null, raum: draft });
      }
      case "NOCHMAL": {
        if (raum.status !== "ENDE") return abgelehnt(KONFLIKT, "Nochmal geht erst nach dem Protokoll.");
        const draft = kopiere(raum);
        draft.letzteEreignisse = [];
        starteRunde(draft, now, rng, true);
        draft.updatedAt = now;
        draft.revision += 1;
        return quittung({ ok: true, code: OK, fehler: null, raum: draft });
      }
      default:
        return abgelehnt(UNGUELTIG, "Diese Aktion kennt der TV nicht.");
    }
  }

  // --- Handy-Aktionen ----------------------------------------------------
  if (!raum.spieler.some((s) => s.id === akteur.spielerId)) {
    return abgelehnt(VERBOTEN, "Du spielst nicht in dieser Runde mit.");
  }

  // Erst die Zeit laufen lassen (Dossier, Zugriff, Abstimmung, Zeitablauf).
  // Der Akteur selbst gilt dabei als anwesend.
  const vorher = advance(raum, now, rng, akteur.spielerId);
  const draft = vorher === raum ? kopiere(raum) : kopiere(vorher);
  const ich = draft.spieler.find((s) => s.id === akteur.spielerId)!;
  // Eine Hand-Aktion ist ein Lebenszeichen: wer gerade als still galt, ist da.
  ich.letzteAktionAm = now;
  ich.verbunden = true;

  const ergebnis = (): AktionsErgebnis => {
    draft.updatedAt = now;
    draft.ablaufAt = now + NULLSTUNDE_ROOM_TTL_MS;
    draft.revision += 1;
    return quittung({ ok: true, code: OK, fehler: null, raum: draft });
  };
  const fehler = (code: number, text: string): AktionsErgebnis => quittung({ ok: false, code, fehler: text, raum: vorher });

  switch (aktion.type) {
    case "PING":
      return ergebnis();

    case "CLAIM_INPUT": {
      if (draft.status !== "RUNNING" || draft.phase !== "TRESOR_ACTIVE") {
        return fehler(KONFLIKT, "Gerade läuft kein Zugriff auf den Tresor.");
      }
      if (ich.gesperrt) return fehler(KONFLIKT, "Du bist für diese Runde gesperrt.");
      if (draft.zugriff) return fehler(KONFLIKT, "Jemand anderes hat gerade den Zugriff.");
      draft.zugriff = { spielerId: ich.id, bis: now + NULLSTUNDE_ZUGRIFF_MS };
      ereignis(draft, "ZUGRIFF", now, `${ich.name} übernimmt die Eingabe.`, { spielerId: ich.id });
      return ergebnis();
    }

    case "ENTER_DIGIT": {
      if (draft.status !== "RUNNING" || draft.phase !== "TRESOR_ACTIVE") {
        return fehler(KONFLIKT, "Gerade ist keine Eingabe möglich.");
      }
      if (!Number.isInteger(aktion.ziffer) || aktion.ziffer < 0 || aktion.ziffer > 9) {
        return fehler(UNGUELTIG, "Nur Ziffern von 0 bis 9.");
      }
      if (ich.gesperrt) return fehler(KONFLIKT, "Du bist für diese Runde gesperrt.");
      if (!draft.zugriff || draft.zugriff.spielerId !== ich.id) {
        return fehler(KONFLIKT, "Du hast gerade keinen Zugriff.");
      }
      const stelle = draft.zylinderAufgedeckt;
      if (stelle >= draft.zylinderAnzahl || !draft.geheim) {
        return fehler(KONFLIKT, "Der Tresor ist bereits offen.");
      }
      const richtig = draft.geheim[stelle] === aktion.ziffer;
      draft.zugriff = null;
      draft.naechsteEingabeNr += 1;
      const nr = draft.naechsteEingabeNr;
      if (richtig) {
        draft.aufgedeckt[stelle] = aktion.ziffer;
        draft.zylinderAufgedeckt += 1;
        draft.deadlineAt += NULLSTUNDE_RICHTIG_BONUS_MS;
        draft.phaseEndetAt = draft.deadlineAt;
        draft.bonusMs += NULLSTUNDE_RICHTIG_BONUS_MS;
        draft.eingaben.push({
          nr,
          spielerId: ich.id,
          name: ich.name,
          bei: now,
          zylinder: stelle,
          ziffer: aktion.ziffer,
          richtig: true,
          sicherungenDanach: draft.sicherungen,
          restMsDanach: Math.max(0, draft.deadlineAt - now),
        });
        ereignis(draft, "RICHTIG", now, `Zylinder ${stelle + 1} rastet ein. +15 Sekunden.`, {
          spielerId: ich.id,
          zylinder: stelle,
        });
        if (draft.zylinderAufgedeckt >= draft.zylinderAnzahl) {
          beendeRunde(draft, "LOYALISTEN_SIEG", "TRESOR_OFFEN", now);
        }
      } else {
        draft.sicherungen = Math.max(0, draft.sicherungen - 1);
        draft.eingaben.push({
          nr,
          spielerId: ich.id,
          name: ich.name,
          bei: now,
          zylinder: stelle,
          ziffer: aktion.ziffer,
          richtig: false,
          sicherungenDanach: draft.sicherungen,
          restMsDanach: Math.max(0, draft.deadlineAt - now),
        });
        ereignis(draft, "FALSCH", now, `Falsche Ziffer. Eine Sicherung brennt durch (${draft.sicherungen} übrig).`, {
          spielerId: ich.id,
          zylinder: stelle,
        });
        trinke(draft, ich, NULLSTUNDE_SCHLUCK.falscheZiffer, "FALSCHE_ZIFFER", now);
        if (draft.sicherungen <= 0) {
          beendeRunde(draft, "SABOTEUR_SIEG", "TRESOR_EXPLODIERT", now);
        }
      }
      return ergebnis();
    }

    case "TRIGGER_LOCKDOWN": {
      if (ich.lockdownsUebrig <= 0) {
        return fehler(KONFLIKT, "Dein Lockdown ist in dieser Runde verbraucht.");
      }
      if (draft.status !== "RUNNING" || draft.phase !== "TRESOR_ACTIVE") {
        return fehler(KONFLIKT, "Ein Lockdown geht nur, solange der Tresor läuft.");
      }
      draft.eingefrorenRestMs = Math.max(0, draft.deadlineAt - now);
      draft.lockdown = {
        ausgeloestVon: ich.id,
        beginntAt: now,
        endetAt: now + NULLSTUNDE_LOCKDOWN_VOTE_MS,
        stimmen: [],
        ergebnis: null,
      };
      draft.phase = "LOCKDOWN_VOTE";
      draft.phaseEndetAt = now + NULLSTUNDE_LOCKDOWN_VOTE_MS;
      draft.zugriff = null;
      ich.lockdownsUebrig -= 1;
      ereignis(draft, "LOCKDOWN_START", now, `${ich.name} ruft den Lockdown aus. Der Timer friert ein.`, {
        spielerId: ich.id,
      });
      return ergebnis();
    }

    case "VOTE": {
      if (draft.status !== "RUNNING" || draft.phase !== "LOCKDOWN_VOTE" || !draft.lockdown || draft.lockdown.ergebnis) {
        return fehler(KONFLIKT, "Gerade läuft keine Abstimmung.");
      }
      const ziel = draft.spieler.find((s) => s.id === aktion.zielId);
      if (!ziel) return fehler(UNGUELTIG, "Diese Person spielt nicht mit.");
      if (ziel.id === ich.id) return fehler(KONFLIKT, "Du kannst nicht für dich selbst stimmen.");
      if (draft.lockdown.stimmen.some((s) => s.waehlerId === ich.id)) {
        return fehler(KONFLIKT, "Du hast schon abgestimmt.");
      }
      draft.lockdown.stimmen.push({ waehlerId: ich.id, zielId: ziel.id, bei: now });
      if (hatMehrheit(draft) || alleHabenGewaehlt(draft)) werteAbstimmungAus(draft, now);
      return ergebnis();
    }

    default:
      return fehler(UNGUELTIG, "Unbekannte Aktion.");
  }
}

// ---------------------------------------------------------------------------
// Getrennte Sichten
// ---------------------------------------------------------------------------

function wirkungAus(raum: NullstundeRaum): NullstundeWirkung {
  for (let i = raum.letzteEreignisse.length - 1; i >= 0; i -= 1) {
    const e = raum.letzteEreignisse[i];
    if (e.art === "RICHTIG" || e.art === "FALSCH") {
      return { art: e.art, nr: e.nr, bei: e.bei, zylinder: e.zylinder ?? 0, spielerId: e.spielerId ?? "" };
    }
    if (e.art === "ZUGRIFF_ABGELAUFEN") return { art: "ZUGRIFF_ABGELAUFEN", nr: e.nr, bei: e.bei };
    if (e.art === "LOCKDOWN_START") return { art: "LOCKDOWN_START", nr: e.nr, bei: e.bei };
    if (
      e.art === "LOCKDOWN_ENTLARVT" ||
      e.art === "LOCKDOWN_GESPERRT" ||
      e.art === "LOCKDOWN_GLEICHSTAND" ||
      e.art === "LOCKDOWN_OHNE_MEHRHEIT"
    ) {
      return { art: "LOCKDOWN_ENDE", nr: e.nr, bei: e.bei };
    }
  }
  return null;
}

/** Rein: Sicht für den TV (playerId = null) oder für genau einen Spieler. */
export function getClientView(
  raum: NullstundeRaum,
  playerId: string | null,
  now: number = Date.now(),
): NullstundeSicht {
  const regeln = NULLSTUNDE_REGELN[raum.settings.schwierigkeit];
  const geordnet = [...raum.spieler].sort((a, b) => a.sitz - b.sitz);
  const trink = raum.settings.edition === "TRINK";
  const imSpiel = raum.status === "RUNNING";
  const restMs = raum.protokoll
    ? 0
    : raum.phase === "TRESOR_ACTIVE"
      ? Math.max(0, raum.deadlineAt - now)
      : raum.phase === "LOCKDOWN_VOTE"
        ? raum.eingefrorenRestMs
        : raum.phase === "DOSSIER_DEAL"
          ? Math.max(0, raum.phaseEndetAt - now)
          : regeln.dauerMs;

  const verbundene = raum.spieler.filter((s) => s.verbunden).length;
  const lockdown = raum.lockdown
    ? {
        aktiv: raum.phase === "LOCKDOWN_VOTE" && !raum.lockdown.ergebnis,
        ausgeloestVon: raum.lockdown.ausgeloestVon,
        ausgeloestVonName: raum.spieler.find((s) => s.id === raum.lockdown!.ausgeloestVon)?.name ?? null,
        beginntAt: raum.lockdown.beginntAt,
        endetAt: raum.lockdown.endetAt,
        stimmenAbgegeben: raum.lockdown.stimmen.length,
        stimmenNoetig: mehrheitNoetig(verbundene),
        waehlerIds: raum.lockdown.stimmen.map((s) => s.waehlerId),
        ergebnis: raum.lockdown.ergebnis,
      }
    : null;

  const zugriffSpieler = raum.zugriff ? raum.spieler.find((s) => s.id === raum.zugriff!.spielerId) : null;

  const basis = {
    code: raum.code,
    revision: raum.revision,
    now,
    status: raum.status,
    phase: raum.phase,
    phaseEndetAt: raum.phaseEndetAt,
    settings: { ...raum.settings, tarnHinweis: raum.settings.tarnHinweis !== false },
    regeln: { ...regeln },
    runde: raum.runde,
    spieler: geordnet.map((s) => ({
      id: s.id,
      name: s.name,
      sitz: s.sitz,
      istGast: s.istGast,
      verbunden: s.verbunden,
      gesperrt: s.gesperrt,
      schluckeGesamt: trink ? s.schluckeGesamt : 0,
    })),
    sicherungen: raum.sicherungen,
    sicherungenMax: raum.sicherungenMax,
    zylinderAnzahl: raum.zylinderAnzahl,
    zylinderAufgedeckt: raum.zylinderAufgedeckt,
    aufgedeckt: [...raum.aufgedeckt],
    zugriff: raum.zugriff
      ? {
          spielerId: raum.zugriff.spielerId,
          name: zugriffSpieler?.name ?? "",
          bis: raum.zugriff.bis,
          restMs: Math.max(0, raum.zugriff.bis - now),
        }
      : null,
    restMs,
    deadlineAt: raum.phase === "TRESOR_ACTIVE" ? raum.deadlineAt : null,
    pausiert: raum.phase === "LOCKDOWN_VOTE",
    eingefrorenRestMs: raum.eingefrorenRestMs,
    lockdown,
    wirkung: wirkungAus(raum),
    ereignisse: raum.letzteEreignisse.map((e) => ({ ...e })),
    // Das Protokoll erscheint erst, wenn die Runde vorbei ist – dann ist es öffentlich.
    protokoll: raum.status === "ENDE" && raum.protokoll ? raum.protokoll : null,
  };

  if (!playerId) {
    const tv: NullstundeTvSicht = { art: "tv", ...basis };
    return tv;
  }

  const ich = raum.spieler.find((s) => s.id === playerId);
  if (!ich) {
    // Kein Sitz: nur die öffentliche TV-Sicht, nie Geheimnisse.
    const tv: NullstundeTvSicht = { art: "tv", ...basis };
    return tv;
  }

  const auftrag = ich.auftragId ? AUFTRAEGE[ich.auftragId] : null;
  const hatZugriff = Boolean(imSpiel && raum.phase === "TRESOR_ACTIVE" && raum.zugriff?.spielerId === ich.id);
  const hand: NullstundeHandSicht = {
    art: "hand",
    ...basis,
    me: {
      id: ich.id,
      name: ich.name,
      rolle: ich.rolle,
      hinweise: ich.hinweise.map((h) => ({ ...h })),
      auftrag,
      gesperrt: ich.gesperrt,
      lockdownsUebrig: ich.lockdownsUebrig,
      hatZugriff,
      zugriffEndetAt: hatZugriff && raum.zugriff ? raum.zugriff.bis : null,
      kannZugriffUebernehmen:
        imSpiel && raum.phase === "TRESOR_ACTIVE" && !ich.gesperrt && raum.zugriff === null,
      kannEingeben: hatZugriff && !ich.gesperrt,
      kannLockdownAusloesen: imSpiel && raum.phase === "TRESOR_ACTIVE" && ich.lockdownsUebrig > 0,
      aktuelleStelle: raum.zylinderAufgedeckt,
      hatAbgestimmt: raum.lockdown?.stimmen.some((s) => s.waehlerId === ich.id) ?? false,
      kannAbstimmen:
        imSpiel &&
        raum.phase === "LOCKDOWN_VOTE" &&
        Boolean(raum.lockdown) &&
        !raum.lockdown!.ergebnis &&
        !(raum.lockdown!.stimmen.some((s) => s.waehlerId === ich.id)),
      schluckeGesamt: trink ? ich.schluckeGesamt : 0,
      schluckeRunde: trink ? ich.schluckeRunde : 0,
      verbunden: ich.verbunden,
    },
  };
  return hand;
}

/** Nur für Tests und Runtime: Phase eines Raums nach einem Zeitschritt. */
export function phaseNach(raum: NullstundeRaum, now: number): NullstundePhase | null {
  return advance(raum, now).phase;
}

export type { NullstundeRolle };
