/**
 * NULLSTUNDE – Hinweis-Generator, Regelprüfung, Backtracking-Solver und die
 * Saboteur-Aufträge. Reine Logik ohne Server-Importe, damit Tests und Runtime
 * dieselben Regeln nutzen.
 *
 * Grundsatz: Jeder Hinweis ist eine Regel, die für den geheimen Code wahr ist.
 * Die Gesamtheit aller Hinweise hat vor Rundenstart nachweislich genau eine
 * Lösung (Backtracking). Ein Saboteur erhält nie einen Hinweis.
 */
import type {
  Auftrag,
  AuftragId,
  Hinweis,
  HinweisRegel,
  HinweisTyp,
  NullstundeSchwierigkeit,
  RundenAusgang,
  RundenGrund,
} from "./types";

type Zufall = () => number;

// ---------------------------------------------------------------------------
// Regeln prüfen
// ---------------------------------------------------------------------------

/** Alle Stellen (0-basiert), die eine Regel berührt. */
export function beteiligteStellen(regel: HinweisRegel): number[] {
  switch (regel.art) {
    case "EXAKT":
    case "PARITAET":
    case "AUSSCHLUSS":
      return [regel.pos];
    case "VERGLEICH":
    case "DIFFERENZ":
      return [regel.a, regel.b];
    case "SUMME":
      return [...regel.positionen];
    case "REIHENFOLGE":
      return [...regel.ketten];
  }
}

/** Ist die Regel mit diesen Werten erfüllt? Werte sind volle Ziffern 0–9. */
export function regelErfuellt(regel: HinweisRegel, werte: readonly number[]): boolean {
  switch (regel.art) {
    case "EXAKT":
      return werte[regel.pos] === regel.wert;
    case "PARITAET":
      return werte[regel.pos] % 2 === (regel.gerade ? 0 : 1);
    case "VERGLEICH":
      return regel.groesser ? werte[regel.a] > werte[regel.b] : werte[regel.a] < werte[regel.b];
    case "SUMME": {
      let summe = 0;
      for (const pos of regel.positionen) summe += werte[pos];
      return summe === regel.summe;
    }
    case "DIFFERENZ":
      return Math.abs(werte[regel.a] - werte[regel.b]) === regel.diff;
    case "AUSSCHLUSS":
      return !regel.werte.includes(werte[regel.pos]);
    case "REIHENFOLGE": {
      for (let i = 1; i < regel.ketten.length; i += 1) {
        const vorher = werte[regel.ketten[i - 1]];
        const jetzt = werte[regel.ketten[i]];
        if (regel.aufsteigend ? !(vorher < jetzt) : !(vorher > jetzt)) return false;
      }
      return true;
    }
  }
}

/** Erfüllen alle Regeln diesen Code? */
export function erfuelltAlle(regeln: readonly HinweisRegel[], werte: readonly number[]): boolean {
  return regeln.every((regel) => regelErfuellt(regel, werte));
}

// ---------------------------------------------------------------------------
// Backtracking-Solver
// ---------------------------------------------------------------------------

export interface LoesungsZahl {
  anzahl: number;
  loesung: number[] | null;
}

/**
 * Zählt Lösungen der Regeln über `stellen` Ziffern (0–9, Wiederholungen
 * erlaubt – der Solver nimmt nichts an, was nicht in den Hinweisen steht).
 * Bricht bei `grenze` ab. Mit Grenze 2 genügt das für „genau eine Lösung“.
 */
export function zaehleLoesungen(
  regeln: readonly HinweisRegel[],
  stellen: number,
  grenze = 2,
): LoesungsZahl {
  const werte: (number | null)[] = new Array<number | null>(stellen).fill(null);
  const nachTiefe: HinweisRegel[][] = Array.from({ length: stellen }, () => []);
  for (const regel of regeln) {
    const stellenDerRegel = beteiligteStellen(regel);
    let max = 0;
    for (const pos of stellenDerRegel) if (pos > max) max = pos;
    nachTiefe[max].push(regel);
  }

  const nummern: number[] = new Array<number>(stellen).fill(0);
  let anzahl = 0;
  let loesung: number[] | null = null;

  const rek = (pos: number): void => {
    if (anzahl >= grenze) return;
    if (pos === stellen) {
      anzahl += 1;
      if (!loesung) loesung = nummern.slice();
      return;
    }
    for (let ziffer = 0; ziffer <= 9; ziffer += 1) {
      nummern[pos] = ziffer;
      let ok = true;
      for (const regel of nachTiefe[pos]) {
        if (!regelErfuellt(regel, nummern)) {
          ok = false;
          break;
        }
      }
      if (ok) rek(pos + 1);
      if (anzahl >= grenze) break;
    }
  };
  rek(0);
  return { anzahl, loesung };
}

/** Prüft vor Rundenstart, dass die Hinweise genau eine Lösung haben. */
export function istEindeutigLoesbar(hinweise: readonly Hinweis[], stellen: number, code?: readonly number[]): boolean {
  const regeln = hinweise.map((h) => h.regel);
  if (code && !erfuelltAlle(regeln, code)) return false;
  if (!code) {
    // Ohne Code muss die einzige Lösung zugleich alle Regeln erfüllen – das ist
    // per Konstruktion der Fall; der Code wird von der Runtime mitgegeben.
  }
  return zaehleLoesungen(regeln, stellen, 2).anzahl === 1;
}

// ---------------------------------------------------------------------------
// Code ziehen
// ---------------------------------------------------------------------------

/** Zieht `stellen` verschiedene Ziffern 0–9 gleichverteilt (Fisher-Yates). */
export function erzeugeCode(stellen: number, rng: Zufall = Math.random): number[] {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, stellen);
}

// ---------------------------------------------------------------------------
// Texte und Kandidaten
// ---------------------------------------------------------------------------

/** Kurzer Text fürs Handy: nicht leer, höchstens 46 Zeichen, keine Emojis. */
export function textKurzPruefung(text: string): boolean {
  return text.trim().length > 0 && text.length <= 46 && !/\p{Extended_Pictographic}/u.test(text);
}

export function hinweisText(regel: HinweisRegel): { text: string; textKurz: string } {
  const z = (pos: number) => pos + 1;
  switch (regel.art) {
    case "EXAKT":
      return { text: `Zylinder ${z(regel.pos)} ist ${regel.wert}.`, textKurz: `Zylinder ${z(regel.pos)} ist ${regel.wert}.` };
    case "PARITAET":
      return {
        text: `Zylinder ${z(regel.pos)} ist ${regel.gerade ? "gerade" : "ungerade"}.`,
        textKurz: `Zyl. ${z(regel.pos)} ist ${regel.gerade ? "gerade" : "ungerade"}.`,
      };
    case "VERGLEICH":
      return {
        text: `Zylinder ${z(regel.a)} ist ${regel.groesser ? "größer" : "kleiner"} als Zylinder ${z(regel.b)}.`,
        textKurz: `Zyl. ${z(regel.a)} ${regel.groesser ? ">" : "<"} Zyl. ${z(regel.b)}.`,
      };
    case "SUMME":
      if (regel.positionen.length === 2) {
        return {
          text: `Zylinder ${z(regel.positionen[0])} und Zylinder ${z(regel.positionen[1])} ergeben zusammen ${regel.summe}.`,
          textKurz: `Zyl. ${z(regel.positionen[0])} + Zyl. ${z(regel.positionen[1])} = ${regel.summe}.`,
        };
      }
      return {
        text: `Alle Zylinder ergeben zusammen ${regel.summe}.`,
        textKurz: `Summe aller Zylinder: ${regel.summe}.`,
      };
    case "DIFFERENZ":
      return {
        text: `Zylinder ${z(regel.a)} und Zylinder ${z(regel.b)} unterscheiden sich um ${regel.diff}.`,
        textKurz: `Abstand Zyl. ${z(regel.a)} und ${z(regel.b)}: ${regel.diff}.`,
      };
    case "AUSSCHLUSS":
      return {
        text: `Zylinder ${z(regel.pos)} ist weder ${regel.werte[0]} noch ${regel.werte[1]}.`,
        textKurz: `Zyl. ${z(regel.pos)} ist nicht ${regel.werte[0]} und nicht ${regel.werte[1]}.`,
      };
    case "REIHENFOLGE": {
      const zeichen = regel.aufsteigend ? " < " : " > ";
      const kette = regel.ketten.map((pos) => `Zylinder ${z(pos)}`).join(zeichen);
      const kurz = regel.ketten.map((pos) => `Zyl. ${z(pos)}`).join(zeichen);
      return { text: `${kette}.`, textKurz: `${kurz}.` };
    }
  }
}

function regelSchluessel(regel: HinweisRegel): string {
  return JSON.stringify(regel);
}

/** Alle wahren Kandidaten zu einem Code, gemischt. */
function baueKandidaten(code: readonly number[], rng: Zufall): HinweisRegel[] {
  const n = code.length;
  const regeln: HinweisRegel[] = [];
  const gesehen = new Set<string>();
  const dazu = (regel: HinweisRegel, chance = 1) => {
    const key = regelSchluessel(regel);
    if (gesehen.has(key)) return;
    if (chance < 1 && rng() > chance) return;
    gesehen.add(key);
    regeln.push(regel);
  };

  for (let pos = 0; pos < n; pos += 1) {
    dazu({ art: "EXAKT", pos, wert: code[pos] });
    dazu({ art: "PARITAET", pos, gerade: code[pos] % 2 === 0 });
    // Zwei verbotene Werte, die nicht der Code-Ziffer entsprechen.
    const verboten = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== code[pos]);
    for (let i = verboten.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [verboten[i], verboten[j]] = [verboten[j], verboten[i]];
    }
    dazu({ art: "AUSSCHLUSS", pos, werte: [verboten[0], verboten[1]] }, 0.8);
  }
  for (let a = 0; a < n; a += 1) {
    for (let b = a + 1; b < n; b += 1) {
      if (code[a] !== code[b]) {
        dazu({ art: "VERGLEICH", a, b, groesser: code[a] > code[b] }, 0.8);
        const diff = Math.abs(code[a] - code[b]);
        if (diff >= 1 && diff <= 5) dazu({ art: "DIFFERENZ", a, b, diff }, 0.5);
      }
      dazu({ art: "SUMME", positionen: [a, b], summe: code[a] + code[b] }, 0.6);
    }
  }
  dazu({ art: "SUMME", positionen: Array.from({ length: n }, (_, i) => i), summe: code.reduce((s, d) => s + d, 0) });

  // Monotone Ketten ab drei Stellen: aufsteigend oder absteigend.
  const ketten: { ketten: number[]; aufsteigend: boolean }[] = [];
  const suche = (start: number, pfad: number[], aufsteigend: boolean) => {
    if (pfad.length >= 3) ketten.push({ ketten: [...pfad], aufsteigend });
    for (let naechste = start + 1; naechste < n; naechste += 1) {
      const letzte = pfad[pfad.length - 1];
      const passt = aufsteigend ? code[naechste] > code[letzte] : code[naechste] < code[letzte];
      if (passt) suche(naechste, [...pfad, naechste], aufsteigend);
    }
  };
  for (let start = 0; start < n; start += 1) {
    suche(start, [start], true);
    suche(start, [start], false);
  }
  for (let i = ketten.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [ketten[i], ketten[j]] = [ketten[j], ketten[i]];
  }
  for (const kette of ketten.slice(0, 8)) {
    dazu({ art: "REIHENFOLGE", ketten: kette.ketten, aufsteigend: kette.aufsteigend });
  }

  for (let i = regeln.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [regeln[i], regeln[j]] = [regeln[j], regeln[i]];
  }
  return regeln;
}

// ---------------------------------------------------------------------------
// Hinweise erzeugen und verteilen
// ---------------------------------------------------------------------------

export interface HinweisErgebnis {
  /** Alle Hinweise der Runde in Vergabereihenfolge. */
  hinweise: Hinweis[];
  /** Spieler-Kennung → eigene Hinweise (jeder Loyalist hat mindestens einen). */
  verteilung: Record<string, Hinweis[]>;
  /** Saboteure erhalten keine Hinweise. */
  loesung: number[];
  anzahlLoesungen: number;
}

export interface HinweisOptionen {
  code: readonly number[];
  /** Kennungen der Loyalisten in Sitzreihenfolge. */
  loyalisten: readonly string[];
  schwierigkeit: NullstundeSchwierigkeit;
  rng?: Zufall;
}

const MAX_HINWEISE = 12;

/**
 * Erzeugt Hinweise für eine Runde. Reihenfolge:
 * 1. In ESKALATION ist ein Reihenfolge-Hinweis Pflicht und kommt zuerst.
 * 2. Dann werden wahre Hinweise gezogen, bis der Solver genau eine Lösung findet.
 * 3. Danach werden wahre Hinweise ergänzt, bis jeder Loyalist mindestens einen
 *    hat (höchstens MAX_HINWEISE; bei 8 Spielern sind höchstens 7 Loyalisten).
 * 4. Die Hinweise werden gemischt und reihum verteilt.
 */
export function erzeugeHinweise(optionen: HinweisOptionen): HinweisErgebnis {
  const rng = optionen.rng ?? Math.random;
  const code = [...optionen.code];
  const loyalisten = [...optionen.loyalisten].sort();
  const pool = baueKandidaten(code, rng);
  const kern: HinweisRegel[] = [];

  if (optionen.schwierigkeit === "ESKALATION") {
    const index = pool.findIndex((regel) => regel.art === "REIHENFOLGE");
    if (index < 0) throw new Error("Eskalation braucht eine Reihenfolge-Regel.");
    kern.push(pool.splice(index, 1)[0]);
  } else {
    // STANDARD: mit erhöhter Chance einen Reihenfolge-Hinweis in den Kern.
    const index = pool.findIndex((regel) => regel.art === "REIHENFOLGE");
    if (index >= 0) kern.push(pool.splice(index, 1)[0]);
  }

  // Immer zuerst einen Hinweis in den Kern, dann prüfen.
  const ergaenzeBisEindeutig = () => {
    let schutz = 0;
    while (zaehleLoesungen(kern, code.length, 2).anzahl !== 1) {
      schutz += 1;
      if (schutz > pool.length + 2) {
        throw new Error("Kein eindeutiger Hinweissatz gefunden.");
      }
      // Bevorzugt starke Hinweise (EXAKT, REIHENFOLGE, SUMME, VERGLEICH),
      // sonst der nächste aus dem gemischten Pool.
      const stark = pool.findIndex((r) => r.art === "EXAKT");
      const index = stark >= 0 && schutz % 2 === 1 ? stark : 0;
      if (index < 0 || pool.length === 0) throw new Error("Hinweispool leer.");
      kern.push(pool.splice(index, 1)[0]);
    }
  };
  ergaenzeBisEindeutig();

  // Jeder Loyalist braucht mindestens einen Hinweis.
  const noetig = Math.min(MAX_HINWEISE, Math.max(loyalisten.length, kern.length));
  let schutz = 0;
  while (kern.length < noetig && pool.length > 0 && schutz < 200) {
    schutz += 1;
    kern.push(pool.shift()!);
  }

  // Mischen, nummerieren, Texte bauen.
  for (let i = kern.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [kern[i], kern[j]] = [kern[j], kern[i]];
  }
  const hinweise: Hinweis[] = kern.map((regel, index) => {
    const typ = regel.art as HinweisTyp;
    const texte = hinweisText(regel);
    return { id: index + 1, typ, regel, text: texte.text, textKurz: texte.textKurz };
  });

  // Endkontrolle: genau eine Lösung und der Code passt zu allen Hinweisen.
  const regeln = hinweise.map((h) => h.regel);
  if (!erfuelltAlle(regeln, code)) throw new Error("Hinweis widerspricht dem Code.");
  const anzahl = zaehleLoesungen(regeln, code.length, 2).anzahl;
  if (anzahl !== 1) throw new Error("Hinweise sind nicht eindeutig lösbar.");

  // Reihum verteilen. Die Reihenfolge der Loyalisten wird gemischt, damit nicht
  // immer Person 1 den ersten Hinweis bekommt.
  const reihenfolge = [...loyalisten];
  for (let i = reihenfolge.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [reihenfolge[i], reihenfolge[j]] = [reihenfolge[j], reihenfolge[i]];
  }
  const verteilung: Record<string, Hinweis[]> = {};
  for (const id of loyalisten) verteilung[id] = [];
  hinweise.forEach((hinweis, index) => {
    const empfaenger = reihenfolge[index % reihenfolge.length];
    verteilung[empfaenger].push(hinweis);
  });

  return { hinweise, verteilung, loesung: code, anzahlLoesungen: anzahl };
}

// ---------------------------------------------------------------------------
// Saboteur-Aufträge
// ---------------------------------------------------------------------------

export const AUFTRAEGE: Record<AuftragId, Auftrag> = {
  BRANDSTIFTER: {
    id: "BRANDSTIFTER",
    text: "Sorge dafür, dass mindestens zwei Sicherungen durchbrennen.",
    textKurz: "Zwei Sicherungen sollen durchbrennen.",
  },
  FALSCHE_HAND: {
    id: "FALSCHE_HAND",
    text: "Gib selbst mindestens eine falsche Ziffer ein.",
    textKurz: "Gib selbst eine falsche Ziffer ein.",
  },
  ZWEITE_HAND: {
    id: "ZWEITE_HAND",
    text: "Gib selbst mindestens zwei falsche Ziffern ein.",
    textKurz: "Gib selbst zwei falsche Ziffern ein.",
  },
  STILLE_HAND: {
    id: "STILLE_HAND",
    text: "Gib selbst eine richtige Ziffer ein und lass mindestens eine Sicherung durchbrennen.",
    textKurz: "Eine richtige Ziffer, eine Sicherung brennt.",
  },
  ZAUNPFOSTEN: {
    id: "ZAUNPFOSTEN",
    text: "Bringe die Gruppe dazu, einen Unschuldigen per Lockdown zu sperren.",
    textKurz: "Ein Unschuldiger wird per Lockdown gesperrt.",
  },
  KALTES_BLUT: {
    id: "KALTES_BLUT",
    text: "Löse selbst einen Lockdown aus, der auf einen Unschuldigen fällt.",
    textKurz: "Dein Lockdown sperrt einen Unschuldigen.",
  },
  UNENTDECKT: {
    id: "UNENTDECKT",
    text: "Überlebe das Rundenende, ohne per Lockdown entlarvt zu werden.",
    textKurz: "Werde nicht per Lockdown entlarvt.",
  },
  UHRENTOD: {
    id: "UHRENTOD",
    text: "Sorge dafür, dass die Zeit abläuft.",
    textKurz: "Die Zeit soll ablaufen.",
  },
  KNALL: {
    id: "KNALL",
    text: "Sorge dafür, dass der Tresor explodiert.",
    textKurz: "Der Tresor soll explodieren.",
  },
  SCHWEIGEND: {
    id: "SCHWEIGEND",
    text: "Greife nicht in die Eingabe ein und werde nicht per Lockdown entlarvt.",
    textKurz: "Keine eigene Eingabe, nicht entlarvt werden.",
  },
  ZWEIFEL: {
    id: "ZWEIFEL",
    text: "Sorge dafür, dass im Lockdown mindestens zwei Stimmen gegen jemand anderen als dich fallen.",
    textKurz: "Zwei Stimmen im Lockdown gegen andere.",
  },
  LETZTE_HAND: {
    id: "LETZTE_HAND",
    text: "Gib selbst die letzte falsche Ziffer ein, die den Tresor sprengt.",
    textKurz: "Deine falsche Ziffer sprengt den Tresor.",
  },
  RENNEN: {
    id: "RENNEN",
    text: "Erreiche einen Saboteur-Sieg in weniger als 90 Sekunden.",
    textKurz: "Saboteur-Sieg in unter 90 Sekunden.",
  },
  SABOTEUR_SIEG: {
    id: "SABOTEUR_SIEG",
    text: "Sorge dafür, dass die Runde mit einem Saboteur-Sieg endet.",
    textKurz: "Die Runde soll mit Saboteur-Sieg enden.",
  },
};

export const AUFTRAG_IDS: AuftragId[] = Object.keys(AUFTRAEGE) as AuftragId[];

export interface AuftragFakten {
  ausgang: RundenAusgang;
  grund: RundenGrund;
  sicherungenVerbraucht: number;
  eigeneFalsch: number;
  eigeneRichtig: number;
  eigeneEingaben: number;
  entlarvt: boolean;
  gesperrteUnschuldige: number;
  eigenerLockdownSperrteUnschuldigen: boolean;
  stimmenGegenAndere: number;
  letzteFalscheExplodierte: boolean;
  dauerMs: number;
}

/** Prüft einen Saboteur-Auftrag gegen die Fakten der Runde. */
export function auftragErfuellt(id: AuftragId, f: AuftragFakten): boolean {
  switch (id) {
    case "BRANDSTIFTER":
      return f.sicherungenVerbraucht >= 2;
    case "FALSCHE_HAND":
      return f.eigeneFalsch >= 1;
    case "ZWEITE_HAND":
      return f.eigeneFalsch >= 2;
    case "STILLE_HAND":
      return f.eigeneRichtig >= 1 && f.sicherungenVerbraucht >= 1;
    case "ZAUNPFOSTEN":
      return f.gesperrteUnschuldige >= 1;
    case "KALTES_BLUT":
      return f.eigenerLockdownSperrteUnschuldigen;
    case "UNENTDECKT":
      return !f.entlarvt;
    case "UHRENTOD":
      return f.grund === "ZEIT_ABGELAUFEN";
    case "KNALL":
      return f.grund === "TRESOR_EXPLODIERT";
    case "SCHWEIGEND":
      return f.eigeneEingaben === 0 && !f.entlarvt;
    case "ZWEIFEL":
      return f.stimmenGegenAndere >= 2;
    case "LETZTE_HAND":
      return f.letzteFalscheExplodierte;
    case "RENNEN":
      return f.ausgang === "SABOTEUR_SIEG" && f.dauerMs < 90_000;
    case "SABOTEUR_SIEG":
      return f.ausgang === "SABOTEUR_SIEG";
  }
}

/** Zieht je Saboteur einen verschiedenen Auftrag. */
export function zieheAuftraege(anzahl: number, rng: Zufall = Math.random): AuftragId[] {
  const pool = [...AUFTRAG_IDS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(anzahl, pool.length));
}
