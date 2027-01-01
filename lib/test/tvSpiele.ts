/**
 * W10 P1: Nur für Prüfläufe. Baut echte Spielräume der drei TV-Spiele in
 * laufenden, End- und Wertungszuständen über die reinen Engines und legt sie
 * in den Prüf-Laufzeiten ab. Nur erreichbar, wenn der Prüfserver
 * `HAUSBOARD_TEST_DIALOGE=1` setzt; im Betrieb wird das Modul nicht benutzt.
 */
import type { LobbyView } from "@/lib/lobby/kinds";
import {
  addPlayer as kfAddPlayer,
  advance as kfAdvance,
  createRoom as kfCreateRoom,
  getClientView as kfSicht,
  setSettings as kfSetSettings,
  startGame as kfStartGame,
} from "@/lib/kopfgeld/engine";
import type { KopfgeldRaum, KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import { setKopfgeldRoomForTests } from "@/lib/kopfgeld/runtime";
import { advanceDuel, createDuel } from "@/lib/kopfgeld/duelle";
import {
  addPlayer as nsAddPlayer,
  advance as nsAdvance,
  applyAction as nsApply,
  createRoom as nsCreateRoom,
  getClientView as nsSicht,
} from "@/lib/nullstunde/engine";
import type { NullstundeHandAktion, NullstundeRaum, NullstundeTvSicht } from "@/lib/nullstunde/types";
import { NULLSTUNDE_DOSSIER_MS } from "@/lib/nullstunde/types";
import { setNullstundeRoomForTests } from "@/lib/nullstunde/runtime";
import {
  addPlayer as smAddPlayer,
  advance as smAdvance,
  applyAction as smApply,
  createRoom as smCreateRoom,
  getClientView as smSicht,
} from "@/lib/schwarzmarkt/engine";
import type { SmRaum, SmTvSicht } from "@/lib/schwarzmarkt/types";
import { setSchwarzmarktRoomForTests } from "@/lib/schwarzmarkt/runtime";

const rngMit = (...werte: number[]): (() => number) => {
  let i = 0;
  return () => werte[Math.min(i++, werte.length - 1)] ?? 0.5;
};
const rngFix = (wert = 0.5): (() => number) => () => wert;

export type TvSpielZustand =
  | "kopfgeld-lauf"
  | "kopfgeld-finale"
  | "kopfgeld-trink"
  | "kopfgeld-duell"
  | "kopfgeld-duell-ergebnis"
  | "nullstunde-lauf"
  | "nullstunde-protokoll"
  | "schwarzmarkt-lauf"
  | "schwarzmarkt-wertung";

/** Baut einen echten Raum im gewünschten Zustand und liefert Lobby + Sicht für die TV-App. */
export function tvSpielLobby(zustand: TvSpielZustand, now: number = Date.now()): LobbyView {
  if (zustand === "kopfgeld-lauf" || zustand === "kopfgeld-finale" || zustand === "kopfgeld-trink" || zustand === "kopfgeld-duell" || zustand === "kopfgeld-duell-ergebnis") {
    const code =
      zustand === "kopfgeld-lauf"
        ? "9101"
        : zustand === "kopfgeld-finale"
          ? "9111"
          : zustand === "kopfgeld-trink"
            ? "9121"
            : zustand === "kopfgeld-duell"
              ? "9131"
              : "9141";
    const raum: KopfgeldRaum = kfCreateRoom(code, "tv:test", now);
    kfAddPlayer(raum, { id: "p:test-nico", name: "Nico", istGast: false }, now);
    kfAddPlayer(raum, { id: "p:test-selina", name: "Selina", istGast: false }, now);
    kfAddPlayer(raum, { id: "p:test-lukas", name: "Lukas", istGast: false }, now);
    kfSetSettings(raum, { length: "standard", edition: zustand === "kopfgeld-trink" ? "trink" : "standard" }, now);
    const start = kfStartGame(raum, now, rngMit(0.9, 0.8, 0.7, 0.6, 0.5, 0.4));
    if (!start.ok) throw new Error(start.fehler ?? "Start fehlgeschlagen");
    let fertig = kfAdvance(raum, now + 250, rngMit(0.5));
    if (zustand === "kopfgeld-trink") {
      // W11 P1: Trink-Edition in Runde 3 mit Schlucken und echten Engine-Ereignissen.
      const [p0, p1, p2] = fertig.spieler;
      fertig.runde = 3;
      if (p0) {
        p0.schlucke = 2;
        p0.chips = 4;
        p0.feld = 12;
      }
      if (p1) {
        p1.schlucke = 1;
        p1.chips = 6;
        p1.feld = 9;
      }
      if (p2) {
        p2.schlucke = 0;
        p2.chips = 2;
        p2.feld = 5;
      }
      const basisFolge = Math.max(0, ...fertig.letzteEreignisse.map((e) => e.folge)) + 1;
      fertig.letzteEreignisse = [
        ...fertig.letzteEreignisse.slice(-3),
        { folge: basisFolge, art: "BANK_VERLUST", bei: now, spielerId: p0?.id, text: "Nico verliert 2 Schlucke bei der Bank." },
        { folge: basisFolge + 1, art: "BANK_VERLUST", bei: now, spielerId: p1?.id, text: "Selina verliert 1 Schlucke bei der Bank." },
        { folge: basisFolge + 2, art: "BANK_GEWINN", bei: now, spielerId: p1?.id, text: "Selina gewinnt 5 Chips bei der Bank." },
        { folge: basisFolge + 3, art: "ZIEL", bei: now, spielerId: p0?.id, text: "Nico erreicht den Tresor." },
        { folge: basisFolge + 4, art: "DUELL_START", bei: now, spielerId: p0?.id, zielId: p1?.id, text: "Nico fordert Selina: LICHTSCHLAG." },
      ];
      setKopfgeldRoomForTests(fertig);
      const sichtTrink = kfSicht(fertig, null, now) as KopfgeldTvSicht;
      return { code, kopfgeld: sichtTrink } as unknown as LobbyView;
    }
    if (zustand === "kopfgeld-duell" || zustand === "kopfgeld-duell-ergebnis") {
      // W11 P1: laufendes Duell (LICHTSCHLAG, Licht an) und Duell-Ergebnis.
      const [p0, p1] = fertig.spieler;
      const rng = rngFix(0.5);
      let stand = createDuel("LICHTSCHLAG", p0!.id, p1!.id, now, rng);
      const zielZeit = zustand === "kopfgeld-duell-ergebnis" ? stand.eingabeEndetAt + 1 : (stand.goAt ?? now + 8000) + 200;
      stand = advanceDuel(stand, zielZeit, rng);
      fertig.runde = 4;
      fertig.phase = "MINIGAME_ACTIVE";
      fertig.phaseEndetAt = zielZeit + 5_000;
      fertig.duell = stand;
      fertig.aktiverIndex = 0;
      const basisFolge = Math.max(0, ...fertig.letzteEreignisse.map((e) => e.folge)) + 1;
      fertig.letzteEreignisse = [
        ...fertig.letzteEreignisse.slice(-3),
        { folge: basisFolge, art: "DUELL_START", bei: now, spielerId: p0?.id, zielId: p1?.id, text: "Nico fordert Selina: LICHTSCHLAG." },
        ...(zustand === "kopfgeld-duell-ergebnis"
          ? [{ folge: basisFolge + 1, art: "DUELL_ENDE", bei: now, wert: stand.id, text: `${stand.id}: Gleichstand.` }]
          : []),
      ];
      setKopfgeldRoomForTests(fertig);
      const sichtDuell = kfSicht(fertig, null, zielZeit) as KopfgeldTvSicht;
      return { code, kopfgeld: sichtDuell } as unknown as LobbyView;
    }
    if (zustand === "kopfgeld-finale") {
      const p1 = fertig.spieler[0]!;
      const p2 = fertig.spieler[1]!;
      p1.feld = 36;
      p2.feld = 35;
      p1.missionId = "SCHATTEN";
      p1.missionFortschritt.sabotageGesetzt = 0;
      p1.missionFortschritt.arenaSiege = 0;
      p2.missionId = "JAEGER";
      p2.missionFortschritt.arenaSiege = 2;
      fertig.finaleAusloeserId = p1.id;
      fertig.finaleDurch = "ZIEL";
      fertig.phase = "FIELD_RESOLVE";
      fertig.zug!.aufloesung = { feldIndex: 36, typ: "ZIEL", schritt: "EREIGNIS", endetAt: now + 1200 };
      fertig.phaseEndetAt = now + 1200;
      fertig = kfAdvance(fertig, now + 1200, rngMit(0.5));
    }
    setKopfgeldRoomForTests(fertig);
    const sicht = kfSicht(fertig, null, now) as KopfgeldTvSicht;
    return { code, kopfgeld: sicht } as unknown as LobbyView;
  }

  if (zustand === "nullstunde-lauf" || zustand === "nullstunde-protokoll") {
    const code = zustand === "nullstunde-lauf" ? "9102" : "9112";
    let raum: NullstundeRaum = nsCreateRoom(code, "tv:test", now);
    const namen = ["Nico", "Selina", "Lukas", "Test vier"];
    namen.forEach((name, i) => nsAddPlayer(raum, { id: `p:test-${i}`, name, istGast: false }, now));
    const start = nsApply(raum, { art: "tv", tvId: "tv:test" }, { type: "START" }, now, rngMit(0.4, 0.6, 0.8, 0.2, 0.9, 0.3));
    if (!start.ok) throw new Error(start.fehler ?? "Start fehlgeschlagen");
    raum = start.raum;
    const t = now + NULLSTUNDE_DOSSIER_MS;
    raum = nsAdvance(raum, t, rngFix(0.5));
    if (zustand === "nullstunde-protokoll") {
      let aktuell = raum;
      for (let versuch = 0; versuch < 3; versuch += 1) {
        const hand = { art: "hand" as const, spielerId: "p:test-0" };
        const claim = nsApply(aktuell, hand, { type: "CLAIM_INPUT" }, t + versuch * 1000, rngFix(0.5));
        if (!claim.ok) throw new Error(claim.fehler ?? "Claim fehlgeschlagen");
        const falsch = ((claim.raum.geheim?.[0] ?? 0) + 3 + versuch) % 10;
        const eingabe = nsApply(claim.raum, hand, { type: "ENTER_DIGIT", ziffer: falsch }, t + versuch * 1000 + 500, rngFix(0.5));
        if (!eingabe.ok) throw new Error(eingabe.fehler ?? "Eingabe fehlgeschlagen");
        aktuell = eingabe.raum;
      }
      raum = aktuell;
    }
    setNullstundeRoomForTests(raum);
    const sicht = nsSicht(raum, null, now) as NullstundeTvSicht;
    return { code, nullstunde: sicht } as unknown as LobbyView;
  }

  // Schwarzmarkt
  const code = zustand === "schwarzmarkt-lauf" ? "9103" : "9113";
  const T0 = now;
  let raum: SmRaum = smCreateRoom(code, "tv:test", T0);
  for (const [i, name] of ["Nico", "Selina", "Lukas"].entries()) {
    smAddPlayer(raum, { id: `p:test-${i}`, name, istGast: false }, T0);
  }
  const tv = { art: "tv" as const, tvId: "tv:test" };
  raum = smApply(raum, tv, { type: "SET_SETTINGS", laenge: zustand === "schwarzmarkt-wertung" ? "BLITZ" : "STANDARD", edition: "STANDARD" }, T0, rngFix()).raum;
  raum = smApply(raum, tv, { type: "START" }, T0, rngFix()).raum;
  if (zustand === "schwarzmarkt-wertung") {
    let t = T0;
    const lebende = () => raum.spieler.filter((p) => !p.ausgeschieden).sort((a, b) => a.sitz - b.sitz);
    for (let runde = 1; runde <= 8 && raum.phase !== "GAME_OVER"; runde += 1) {
      raum.koffer = "NIETE";
      if (runde === 8) raum.spieler.find((p) => p.id === "p:test-1")!.geld = 80_001;
      const geber = raum.spieler.find((p) => p.id === raum.geberId)!;
      const ziel = lebende().find((p) => p.id !== geber.id)!;
      const wahl = smApply(raum, { art: "hand", spielerId: geber.id }, { type: "WAEHLE_ZIEL", zielId: ziel.id }, t, rngFix());
      raum = wahl.raum;
      const annahme = smApply(raum, { art: "hand", spielerId: ziel.id }, { type: "ZIEL_ANNEHMEN" }, t + 1000, rngFix());
      raum = annahme.raum;
      let guard = 0;
      t = Math.max(t, raum.phaseEndetAt);
      while (guard++ < 16 && raum.phase !== "KOFFER_INSIGHT" && raum.phase !== "GAME_OVER") {
        t = Math.max(t, raum.phaseEndetAt);
        raum = smAdvance(raum, t, rngFix());
      }
    }
  }
  setSchwarzmarktRoomForTests(raum);
  const sicht = smSicht(raum, null, now) as SmTvSicht;
  return { code, schwarzmarkt: sicht } as unknown as LobbyView;
}
