import { DUELL_IDS, istGueltigesWort, zufallsFrage, zufallsKategorie } from "./content";
import type { DuellEingabe, DuellErgebnis, DuellId, DuellSicht, DuellStand } from "./types";

function wuerfel3(rng: () => number): [number, number, number] {
  return [
    1 + Math.floor(rng() * 6),
    1 + Math.floor(rng() * 6),
    1 + Math.floor(rng() * 6),
  ];
}

function kopiere(stand: DuellStand): DuellStand {
  return JSON.parse(JSON.stringify(stand)) as DuellStand;
}

export function zufallsDuell(rng: () => number): DuellId {
  return DUELL_IDS[Math.floor(rng() * DUELL_IDS.length) % DUELL_IDS.length]!;
}

/** Legt ein Duell an. Alle Zeiten und Geheimwerte kommen vom Server. */
export function createDuel(
  id: DuellId,
  angreiferId: string,
  verteidigerId: string,
  now: number,
  rng: () => number,
): DuellStand {
  const inputStartAt = now + 3000;
  const basis: DuellStand = {
    id,
    angreiferId,
    verteidigerId,
    startAt: now,
    inputStartAt,
    goAt: null,
    lichtAn: false,
    eingabeEndetAt: inputStartAt + 12000,
    ergebnisAb: inputStartAt + 12000 + 2500,
    phase: "INTRO",
    wuerfel: {},
    wuerfelFest: {},
    privateEingaben: {},
    versuche: {},
  };
  if (id === "LICHTSCHLAG") {
    const warten = 4000 + Math.floor(rng() * 1001);
    basis.goAt = inputStartAt + warten;
    basis.eingabeEndetAt = basis.goAt + 5000;
    basis.ergebnisAb = basis.eingabeEndetAt + 2500;
    basis.frage = "Warte auf das Licht.";
  } else if (id === "TRESOR_ZAHL") {
    const frage = zufallsFrage(rng);
    basis.frageId = frage.id;
    basis.frage = `${frage.frage} (${frage.einheit})`;
    basis.zielWert = frage.antwort;
    basis.eingabeEndetAt = inputStartAt + 14000;
    basis.ergebnisAb = basis.eingabeEndetAt + 2500;
  } else if (id === "HERZSCHLAG_STOPP") {
    basis.frage = "Stoppe im Takt des Herzschlags.";
    basis.zielMs = 5500 + Math.floor(rng() * 4001);
    basis.eingabeEndetAt = inputStartAt + 11000;
    basis.ergebnisAb = basis.eingabeEndetAt + 2500;
  } else if (id === "HOHE_KANTE") {
    basis.frage = "Halte oder wirf neu. Höhere Hand gewinnt.";
    basis.wuerfel = { [angreiferId]: wuerfel3(rng), [verteidigerId]: wuerfel3(rng) };
    basis.wuerfelFest = { [angreiferId]: false, [verteidigerId]: false };
    basis.eingabeEndetAt = inputStartAt + 12000;
    basis.ergebnisAb = basis.eingabeEndetAt + 3000;
  } else {
    const kat = zufallsKategorie(rng);
    basis.frageId = kat.id;
    basis.frage = kat.kategorie;
    basis.buchstabe = kat.buchstabe;
    basis.eingabeEndetAt = inputStartAt + 12000;
    basis.ergebnisAb = basis.eingabeEndetAt + 2500;
  }
  return basis;
}

/** Nächster Zeitpunkt, zu dem der Server das Duell fortschreiben muss. */
export function duellNaechsterTermin(stand: DuellStand): number {
  if (stand.phase === "ERGEBNIS") return stand.ergebnisAb;
  if (stand.id === "LICHTSCHLAG") {
    if (stand.phase === "INTRO") return Math.min(stand.inputStartAt, stand.goAt ?? stand.inputStartAt);
    if (!stand.lichtAn && stand.goAt !== null) return stand.goAt;
  }
  return stand.phase === "INTRO" ? stand.inputStartAt : stand.eingabeEndetAt;
}

function beideDa(stand: DuellStand): boolean {
  return Boolean(stand.privateEingaben[stand.angreiferId] && stand.privateEingaben[stand.verteidigerId]);
}

function rang(w: [number, number, number]): { rang: number; summe: number } {
  const [a, b, c] = [...w].sort((x, y) => x - y) as [number, number, number];
  const summe = a + b + c;
  if (a === b && b === c) return { rang: 4, summe };
  if (a + 1 === b && b + 1 === c) return { rang: 3, summe };
  if (a === b || b === c) return { rang: 2, summe };
  return { rang: 1, summe };
}

function frueher(a: DuellEingabe | undefined, b: DuellEingabe | undefined): boolean {
  if (!a) return false;
  if (!b) return true;
  if (a.empfangenAt !== b.empfangenAt) return a.empfangenAt < b.empfangenAt;
  return a.folge < b.folge;
}

function beende(stand: DuellStand, ergebnis: DuellErgebnis, now: number, rng: () => number): void {
  stand.phase = "ERGEBNIS";
  stand.ergebnis = ergebnis;
  stand.ergebnisAb = now + (stand.id === "LICHTSCHLAG" ? 2000 : stand.id === "HOHE_KANTE" ? 3000 : 2500);
  void rng;
}

function werteAus(stand: DuellStand, now: number, rng: () => number): void {
  const aId = stand.angreiferId;
  const bId = stand.verteidigerId;
  const a = stand.privateEingaben[aId];
  const b = stand.privateEingaben[bId];

  if (stand.id === "TRESOR_ZAHL" || stand.id === "HERZSCHLAG_STOPP") {
    const ziel = stand.id === "TRESOR_ZAHL" ? (stand.zielWert ?? 0) : (stand.zielMs ?? 0);
    const zahl = (e: DuellEingabe | undefined) =>
      stand.id === "TRESOR_ZAHL" ? (e?.wert ?? Number.POSITIVE_INFINITY) : e ? e.empfangenAt - stand.inputStartAt : Number.POSITIVE_INFINITY;
    const abstandA = Number.isFinite(zahl(a)) ? Math.abs(zahl(a) - ziel) : Number.POSITIVE_INFINITY;
    const abstandB = Number.isFinite(zahl(b)) ? Math.abs(zahl(b) - ziel) : Number.POSITIVE_INFINITY;
    const abstand: Record<string, number> = {};
    if (Number.isFinite(abstandA)) abstand[aId] = abstandA;
    if (Number.isFinite(abstandB)) abstand[bId] = abstandB;
    let siegerId: string | null = null;
    let grund: DuellErgebnis["grund"] = "GLEICHSTAND";
    if (abstandA < abstandB) {
      siegerId = aId;
      grund = "SIEGER";
    } else if (abstandB < abstandA) {
      siegerId = bId;
      grund = "SIEGER";
    } else if (Number.isFinite(abstandA)) {
      if (frueher(a, b)) {
        siegerId = aId;
        grund = "SIEGER";
      } else if (frueher(b, a)) {
        siegerId = bId;
        grund = "SIEGER";
      }
    } else {
      grund = "ZEIT";
    }
    beende(
      stand,
      {
        siegerId,
        grund,
        offenbarung: {
          abstand,
          ...(stand.id === "TRESOR_ZAHL" ? { zielWert: stand.zielWert } : { zielMs: stand.zielMs }),
        },
      },
      now,
      rng,
    );
    return;
  }

  if (stand.id === "HOHE_KANTE") {
    const wa = stand.wuerfel[aId] ?? [1, 1, 1];
    const wb = stand.wuerfel[bId] ?? [1, 1, 1];
    const ra = rang(wa);
    const rb = rang(wb);
    let siegerId: string | null = null;
    let grund: DuellErgebnis["grund"] = "GLEICHSTAND";
    if (ra.rang !== rb.rang) {
      siegerId = ra.rang > rb.rang ? aId : bId;
      grund = "SIEGER";
    } else if (ra.summe !== rb.summe) {
      siegerId = ra.summe > rb.summe ? aId : bId;
      grund = "SIEGER";
    } else if (frueher(a, b)) {
      siegerId = aId;
      grund = "SIEGER";
    } else if (frueher(b, a)) {
      siegerId = bId;
      grund = "SIEGER";
    }
    beende(stand, { siegerId, grund, offenbarung: { wuerfel: { [aId]: wa, [bId]: wb } } }, now, rng);
    return;
  }

  if (stand.id === "KATEGORIE_BLITZ") {
    if (!stand.ergebnis) {
      beende(stand, { siegerId: null, grund: "ZEIT" }, now, rng);
    }
    return;
  }

  // LICHTSCHLAG ohne Tap
  beende(stand, { siegerId: null, grund: "ZEIT" }, now, rng);
}

/** Schreibt Intro, GO, Fristen und Ergebnisabblendung fort. */
export function advanceDuel(original: DuellStand, now: number, rng: () => number): DuellStand {
  let stand = original;
  for (let schritt = 0; schritt < 6; schritt += 1) {
    const next = kopiere(stand);
    let changed = false;

    if (next.phase === "INTRO" && now >= next.inputStartAt) {
      next.phase = "EINGABE";
      changed = true;
    }
    if (next.phase === "EINGABE" && next.id === "LICHTSCHLAG" && next.goAt !== null && now >= next.goAt && !next.lichtAn) {
      next.lichtAn = true;
      changed = true;
    }

    if (next.phase === "EINGABE" && now >= next.eingabeEndetAt) {
      if (next.id === "LICHTSCHLAG") {
        for (const id of [next.angreiferId, next.verteidigerId]) {
          if (!next.privateEingaben[id]) {
            next.privateEingaben[id] = { art: "TAP", nonce: "zeit", empfangenAt: next.eingabeEndetAt, folge: 0 };
          }
        }
      } else if (next.id === "HOHE_KANTE") {
        for (const id of [next.angreiferId, next.verteidigerId]) {
          if (!next.privateEingaben[id]) {
            next.privateEingaben[id] = {
              art: "WUERFEL",
              maske: [false, false, false],
              nonce: "zeit",
              empfangenAt: next.eingabeEndetAt,
              folge: 0,
            };
            next.wuerfelFest[id] = true;
          }
        }
      }
      werteAus(next, next.eingabeEndetAt, rng);
      changed = true;
    }

    if (!changed) return stand;
    stand = next;
  }
  return stand;
}

export interface DuellEingabeErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  stand: DuellStand;
}

export function applyDuelInput(
  original: DuellStand,
  spielerId: string,
  eingabe: Omit<DuellEingabe, "empfangenAt" | "folge">,
  now: number,
  rng: () => number,
): DuellEingabeErgebnis {
  const stand = kopiere(original);
  if (stand.phase === "ERGEBNIS") return { ok: false, code: 409, fehler: "Das Duell ist entschieden.", stand: original };
  if (spielerId !== stand.angreiferId && spielerId !== stand.verteidigerId) {
    return { ok: false, code: 403, fehler: "Du bist nicht in diesem Duell.", stand: original };
  }
  const anderer = spielerId === stand.angreiferId ? stand.verteidigerId : stand.angreiferId;
  const folge = Object.keys(stand.privateEingaben).length + (stand.versuche[spielerId] ?? 0) + 1;

  if (stand.id === "LICHTSCHLAG") {
    if (eingabe.art !== "TAP") return { ok: false, code: 400, fehler: "Hier zählt nur ein Tipp.", stand: original };
    if (stand.privateEingaben[spielerId]) return { ok: false, code: 409, fehler: "Zu spät.", stand: original };
    if (stand.phase !== "INTRO" && stand.phase !== "EINGABE") return { ok: false, code: 409, fehler: "Zu spät.", stand: original };
    if (now > stand.eingabeEndetAt) return { ok: false, code: 409, fehler: "Zu spät.", stand: original };
    const eintrag: DuellEingabe = { ...eingabe, empfangenAt: now, folge };
    stand.privateEingaben[spielerId] = eintrag;
    if (stand.goAt === null || now < stand.goAt) {
      beende(stand, { siegerId: anderer, grund: "FEHLSTART", offenbarung: { abstand: { [spielerId]: now - (stand.startAt ?? now) } } }, now, rng);
      return { ok: true, code: 200, fehler: null, stand };
    }
    beende(stand, { siegerId: spielerId, grund: "SIEGER", offenbarung: { abstand: { [spielerId]: now - stand.goAt } } }, now, rng);
    return { ok: true, code: 200, fehler: null, stand };
  }

  if (stand.phase !== "EINGABE") return { ok: false, code: 409, fehler: "Noch nicht bereit.", stand: original };
  if (now < stand.inputStartAt || now > stand.eingabeEndetAt) {
    return { ok: false, code: 409, fehler: "Die Eingabezeit ist vorbei.", stand: original };
  }

  if (stand.id === "KATEGORIE_BLITZ") {
    if (eingabe.art !== "WORT") return { ok: false, code: 400, fehler: "Gib ein Wort ein.", stand: original };
    if (stand.privateEingaben[spielerId]) return { ok: false, code: 409, fehler: "Schon abgegeben.", stand: original };
    const text = String(eingabe.text ?? "").trim();
    if (!stand.frageId || !istGueltigesWort(stand.frageId, text)) {
      stand.versuche[spielerId] = (stand.versuche[spielerId] ?? 0) + 1;
      return { ok: false, code: 422, fehler: "Das Wort passt nicht. Noch ein Versuch.", stand };
    }
    stand.privateEingaben[spielerId] = { ...eingabe, text, empfangenAt: now, folge };
    beende(stand, { siegerId: spielerId, grund: "SIEGER", offenbarung: { siegerWort: text } }, now, rng);
    return { ok: true, code: 200, fehler: null, stand };
  }

  if (stand.privateEingaben[spielerId]) {
    return { ok: false, code: 409, fehler: "Schon abgegeben.", stand: original };
  }

  if (stand.id === "TRESOR_ZAHL") {
    if (eingabe.art !== "ZAHL" || typeof eingabe.wert !== "number" || !Number.isFinite(eingabe.wert)) {
      return { ok: false, code: 400, fehler: "Gib eine Zahl ein.", stand: original };
    }
    const wert = Math.max(0, Math.min(1_000_000, Math.round(eingabe.wert)));
    stand.privateEingaben[spielerId] = { ...eingabe, art: "ZAHL", wert, empfangenAt: now, folge };
  } else if (stand.id === "HERZSCHLAG_STOPP") {
    if (eingabe.art !== "STOP") return { ok: false, code: 400, fehler: "Drücke Stopp.", stand: original };
    stand.privateEingaben[spielerId] = { ...eingabe, art: "STOP", empfangenAt: now, folge };
  } else if (stand.id === "HOHE_KANTE") {
    if (eingabe.art !== "WUERFEL" || !Array.isArray(eingabe.maske) || eingabe.maske.length !== 3) {
      return { ok: false, code: 400, fehler: "Wähle deine Würfel.", stand: original };
    }
    const maske = eingabe.maske.map(Boolean) as [boolean, boolean, boolean];
    const alt = stand.wuerfel[spielerId] ?? [1, 1, 1];
    const neu = [...alt] as [number, number, number];
    for (let i = 0; i < 3; i += 1) if (maske[i]) neu[i] = 1 + Math.floor(rng() * 6);
    stand.wuerfel[spielerId] = neu;
    stand.wuerfelFest[spielerId] = true;
    stand.privateEingaben[spielerId] = { ...eingabe, art: "WUERFEL", maske, empfangenAt: now, folge };
  } else {
    return { ok: false, code: 400, fehler: "Diese Eingabe passt nicht.", stand: original };
  }

  if (beideDa(stand)) werteAus(stand, now, rng);
  return { ok: true, code: 200, fehler: null, stand };
}

/** Ergebnis ist da und die Ergebnisanzeige ist abgelaufen. */
export function duelBereitZumAbschluss(stand: DuellStand, now: number): boolean {
  return stand.phase === "ERGEBNIS" && Boolean(stand.ergebnis) && now >= stand.ergebnisAb;
}

/** Erzwingt den Abschluss (z. B. nach einem Sprung in der Zeit). */
export function duelAbschliessen(stand: DuellStand, now: number, rng: () => number): DuellStand {
  const next = kopiere(stand);
  if (next.phase !== "ERGEBNIS") {
    if (next.id === "HOHE_KANTE") {
      for (const id of [next.angreiferId, next.verteidigerId]) {
        if (!next.privateEingaben[id]) {
          next.privateEingaben[id] = { art: "WUERFEL", maske: [false, false, false], nonce: "zeit", empfangenAt: now, folge: 0 };
          next.wuerfelFest[id] = true;
        }
      }
    }
    werteAus(next, now, rng);
  }
  next.ergebnisAb = Math.min(next.ergebnisAb, now);
  return next;
}

/** Sichere Sicht: TV nie mit privaten Würfeln oder Eingaben, Handy nur mit eigenen. */
export function duelSicht(stand: DuellStand, spielerId: string | null, now: number): DuellSicht {
  const imErgebnis = stand.phase === "ERGEBNIS";
  const lichtAn = stand.id === "LICHTSCHLAG" && stand.goAt !== null && now >= stand.goAt;
  let phase: DuellSicht["phase"];
  if (imErgebnis) phase = "ERGEBNIS";
  else if (stand.phase === "INTRO") phase = "INTRO";
  else if (stand.id === "LICHTSCHLAG" && !lichtAn) phase = "WARTEN";
  else phase = "EINGABE";

  const abgegeben: Record<string, boolean> = {};
  for (const id of [stand.angreiferId, stand.verteidigerId]) {
    abgegeben[id] = Boolean(stand.privateEingaben[id]);
  }
  const istTeilnehmer = spielerId !== null && (spielerId === stand.angreiferId || spielerId === stand.verteidigerId);
  const eigeneWuerfel =
    istTeilnehmer && stand.id === "HOHE_KANTE" && phase !== "INTRO" ? (stand.wuerfel[spielerId] ?? null) : null;
  const reveal = imErgebnis && stand.ergebnis?.offenbarung ? stand.ergebnis.offenbarung : null;

  return {
    id: stand.id,
    angreiferId: stand.angreiferId,
    verteidigerId: stand.verteidigerId,
    phase,
    startAt: stand.startAt,
    inputStartAt: stand.inputStartAt,
    goAt: stand.id === "LICHTSCHLAG" && (lichtAn || imErgebnis) ? stand.goAt : null,
    lichtAn,
    eingabeEndetAt: stand.eingabeEndetAt,
    ergebnisAb: stand.ergebnisAb,
    frage: stand.frage ?? null,
    buchstabe: stand.buchstabe ?? null,
    zielWert: imErgebnis ? (reveal?.zielWert ?? stand.zielWert ?? null) : null,
    zielMs: imErgebnis ? (reveal?.zielMs ?? stand.zielMs ?? null) : null,
    abgegeben,
    ergebnis: imErgebnis && stand.ergebnis ? stand.ergebnis : null,
    wuerfel: imErgebnis && reveal?.wuerfel ? reveal.wuerfel : null,
    eigeneWuerfel,
    eigeneEingabe: istTeilnehmer ? (stand.privateEingaben[spielerId] ?? null) : null,
    versuche: istTeilnehmer ? (stand.versuche[spielerId] ?? 0) : 0,
  };
}
