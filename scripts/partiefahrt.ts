/**
 * Partie-Simulation für die Balance, ohne Browser.
 *
 * Sie fährt die echten Regeln aus lib/familieparty/logic.ts: derselbe
 * advance-Fortschritt, dieselben Würfe, dieselben Taler- und Kartenwerte.
 * Minispiele werden mit einer festen Fertigkeit je Spieler aufgelöst.
 *
 * Start: npm run partiefahrt
 */

import { addPlayer, getRoom, mutateRoom, openRoom, startGame } from "@/lib/games/runtime";
import { familyMinigamePhone } from "@/lib/familieparty/minigames/framework";
import { kategorieVon, type MinigameKategorie } from "@/lib/familieparty/minigames/kategorien";
import {
  advanceFamilieParty,
  inputFamiliePartyMinigame,
  resolveFamiliePartyField,
  rollFamilieParty,
  totalKeys,
} from "@/lib/familieparty/logic";
import type { FamiliePartyRoom } from "@/lib/games/types";

/** Fester Zufallskeim: gleicher Keim, gleicher Lauf. */
function mulberry32(keim: number): () => number {
  let a = keim >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Spieler = { id: string; name: string; fertigkeit: number };
const SPIELER: Spieler[] = [
  { id: "p:sim-a", name: "Ada", fertigkeit: 0.5 },
  { id: "p:sim-b", name: "Bo", fertigkeit: Number(process.env.FP_SKILL_B ?? 0.6) },
  { id: "p:sim-c", name: "Cy", fertigkeit: 0.6 },
  { id: "p:sim-d", name: "Di", fertigkeit: 0.55 },
];

export type RundenZeile = {
  runde: number;
  taler: Record<string, number>;
  schluessel: Record<string, number>;
  karten: Record<string, number>;
  fuehrend: string[];
};

export type MiniErgebnis = { kategorie: MinigameKategorie; gewinner: string; anzahl: number };

export type Lauf = {
  keim: number;
  minispiele: MiniErgebnis[];
  runden: RundenZeile[];
  ende: { taler: Record<string, number>; schluessel: Record<string, number>; plaetze: string[] };
  fuehrendNachRunde2: string[];
  sieger: string;
};

function stand(room: FamiliePartyRoom): RundenZeile {
  const taler: Record<string, number> = {};
  const schluessel: Record<string, number> = {};
  const karten: Record<string, number> = {};
  for (const p of room.players) {
    taler[p.name] = room.coins[p.id] ?? 0;
    const k = room.keys[p.id];
    schluessel[p.name] = totalKeys(k);
    karten[p.name] = (room.hand[p.id] ?? []).length;
  }
  return { runde: room.round, taler, schluessel, karten, fuehrend: leader(room) };
}

function leader(room: FamiliePartyRoom): string[] {
  const rows = room.players.map((p) => ({ name: p.name, taler: room.coins[p.id] ?? 0 }));
  const max = Math.max(...rows.map((r) => r.taler));
  return rows.filter((r) => r.taler === max).map((r) => r.name);
}

/** Ein Lauf: alle Runden bis zum Ergebnis. */
export function partie(keim: number, anzahl = 2, maxSchritte = 4000): Lauf {
  const zufall = mulberry32(keim);
  const rng = () => zufall();
  // Eine Uhr und ein Zufall für den ganzen Lauf: gleicher Keim, gleiches Ergebnis.
  const echteZeit = Date.now;
  const echterZufall = Math.random;
  let uhr = 1_700_000_000_000;
  Date.now = () => uhr;
  Math.random = rng;
  const spieler = SPIELER.slice(0, anzahl);
  const erst = spieler[0];
  const raum = openRoom("familieparty", { id: erst.id, name: erst.name, guest: false }, { maxPlayers: spieler.length, familieparty: { durationMin: 20 } });
  const code = raum.code;
  for (const s of spieler.slice(1)) addPlayer(code, { id: s.id, name: s.name, guest: false });
  startGame(code, raum.hostId);

  let t = uhr;
  const runden: RundenZeile[] = [];
  const minispiele: MiniErgebnis[] = [];
  const gezaehlt = new Set<string>();
  let letzteRunde = 0;
  let standNachRunde2: string[] = [];

  let room = getRoom(code) as FamiliePartyRoom;
  for (let schritt = 0; schritt < maxSchritte && room; schritt += 1) {
    if (room.round !== letzteRunde) {
      letzteRunde = room.round;
      const zeile = stand(room);
      runden.push(zeile);
      if (zeile.runde === 3) standNachRunde2 = zeile.fuehrend;
    }
    if (room.phase === "ergebnis") break;

    // Minispiel-Ergebnis festhalten, sobald es feststeht.
    const gelaufen = room.minigame;
    if (gelaufen && gelaufen.status === "ergebnis") {
      const schluessel = `${gelaufen.gameId}@${room.round}`;
      if (!gezaehlt.has(schluessel)) {
        gezaehlt.add(schluessel);
        const werte = Object.entries(gelaufen.awards ?? {}) as [string, number][];
        if (werte.length) {
          const best = Math.max(...werte.map(([, punkte]) => punkte));
          const beste = werte.filter(([, punkte]) => punkte === best).map(([id]) => id);
          // Gleichstand zählt als halber Sieg, sonst gewinnt immer die erste Person.
          minispiele.push({
            kategorie: kategorieVon(gelaufen.gameId),
            gewinner: beste.length === 1 ? beste[0] : "unentschieden",
            anzahl: beste.length,
          });
        }
      }
    }

    // Minispiel: beide Spieler geben mit ihrer Fertigkeit Eingaben ab.
    const mini = room.minigame;
    if (mini && mini.status === "lauf" && mini.run) {
      const reihenfolge = [...spieler].sort(() => rng() - 0.5);
      for (const s of reihenfolge) {
        if (!mini.ranking.includes(s.id)) continue;
        // So spielen wie am Handy: der Aufgabentyp bestimmt die Eingabe.
        const run = (room as FamiliePartyRoom).minigame?.run;
        if (!run) continue;
        const task = familyMinigamePhone(run, s.id, t, null);
        if (!task) continue;
        const gluck = kategorieVon(mini.gameId) === "glueck";
        // Fertigkeit wirkt nur, wo Übung hilft; bei Glück bleibt der Zufall.
        const genau = gluck ? 0.5 : s.fertigkeit;
        const min = task.min ?? 0;
        const max = task.max ?? 100;
        const spanne = max - min;
        const ziel = min + spanne * (0.3 + 0.4 * genau);
        const fehler = (zufall() - 0.5) * spanne * (gluck ? 0.6 : 0.8 * (1 - genau));
        const wert = Math.round(ziel + fehler);
        const auswahl = task.options?.length ?? task.cards?.length ?? 4;
        const art =
          task.mode === "number"
            ? { kind: "number" as const, value: wert }
            : task.mode === "range" || task.mode === "slider" || task.mode === "estimate"
              ? { kind: "estimate" as const, value: wert }
              : task.mode === "sequence" || task.mode === "grid" || task.mode === "choice" || task.mode === "sort"
                ? {
                    kind: "cell" as const,
                    // Wissen: geraten, nicht gesetzt; kein Automatiksieg.
                    value: String(Math.floor(zufall() * auswahl)),
                    index: Math.floor(zufall() * auswahl),
                  }
                : { kind: "tap" as const };
        // Geschick: mehr Tipps je besser, aber der Abstand bleibt klein.
        const runden = gluck ? 1 : 2 + Math.round(s.fertigkeit * 3);
        // Wer besser ist, tippt schneller; das trennt die Gleichstände.
        const takt = gluck ? 120 : Math.round(700 - s.fertigkeit * 600);
        for (let i = 0; i < runden; i += 1) {
          room = (mutateRoom(code, (r) => {
            try {
              return inputFamiliePartyMinigame(r as FamiliePartyRoom, s.id, art, t, "phone");
            } catch {
              return r;
            }
          }) ?? room) as FamiliePartyRoom;
          t += takt;
        }
      }
    }

    // Zugweise Entscheidung mit den echten Regeln.
    if (room.phase === "wurf") {
      const wer = room.players[room.turnIndex]?.id;
      t += 2500;
      if (wer) {
        room = (mutateRoom(code, (r) => {
          try {
            return rollFamilieParty(r as FamiliePartyRoom, wer, t, rng);
          } catch {
            return advanceFamilieParty(r as FamiliePartyRoom, t);
          }
        }) ?? room) as FamiliePartyRoom;
      }
    } else if (room.phase === "feld" && !room.junction) {
      const wer = room.players[room.turnIndex]?.id;
      t += 2500;
      if (wer) {
        room = (mutateRoom(code, (r) => {
          try {
            return resolveFamiliePartyField(r as FamiliePartyRoom, wer, t);
          } catch {
            return advanceFamilieParty(r as FamiliePartyRoom, t);
          }
        }) ?? room) as FamiliePartyRoom;
      }
    } else {
      t += 2500;
      room = (mutateRoom(code, (r) => advanceFamilieParty(r as FamiliePartyRoom, t)) ?? room) as FamiliePartyRoom;
    }
  }

  Date.now = echteZeit;
  Math.random = echterZufall;
  const ende = stand(room);
  const ergebnis = (room as unknown as { result?: { rows: { name: string }[] } }).result;
  const plaetze = ergebnis?.rows.map((r) => r.name) ?? [...room.players].map((p) => p.name).sort((a, b) => (ende.taler[b] ?? 0) - (ende.taler[a] ?? 0));
  const sieger = ergebnis?.rows[0]?.name ?? plaetze[0];

  return { keim, runden, minispiele, ende: { taler: ende.taler, schluessel: ende.schluessel, plaetze }, fuehrendNachRunde2: standNachRunde2, sieger };
}

function prozent(teil: number, ganz: number): string {
  return `${((teil / ganz) * 100).toFixed(0)} %`;
}

type Statistik = {
  anzahl: number;
  laeufe: number;
  fuehrenderGewinnt: number;
  letzterGewinnt: number;
  abstandMittel: number;
  drehtLetzte: number;
  schluesselEntscheiden: number;
};

function messen(anzahl: number, laeufe: number): Statistik {
  let fuehrenderGewinnt = 0;
  let letzterGewinnt = 0;
  let abstand = 0;
  let drehtLetzte = 0;
  let schluesselEntscheiden = 0;
  for (let keim = 1; keim <= laeufe; keim += 1) {
    const lauf = partie(keim, anzahl);
    const vorletzte = lauf.runden[lauf.runden.length - 2];
    const letzte = lauf.runden[lauf.runden.length - 1];
    const nachRunde2 = lauf.runden.find((r) => r.runde === 3);
    if (nachRunde2?.fuehrend.includes(lauf.sieger)) fuehrenderGewinnt += 1;
    if (vorletzte && letzte && !letzte.fuehrend.includes(lauf.sieger)) drehtLetzte += 1;
    if (vorletzte) {
      const reihe = Object.entries(vorletzte.taler).sort((a, b) => b[1] - a[1]);
      abstand += (reihe[0]?.[1] ?? 0) - (reihe[reihe.length - 1]?.[1] ?? 0);
      const letzterName = reihe[reihe.length - 1]?.[0];
      if (letzterName && lauf.sieger === letzterName) letzterGewinnt += 1;
    }
    const siegerSchluessel = lauf.ende.schluessel[lauf.sieger] ?? 0;
    const andere = lauf.ende.plaetze.filter((name) => name !== lauf.sieger);
    const zweiter = andere[0];
    if (zweiter && siegerSchluessel > (lauf.ende.schluessel[zweiter] ?? 0)) schluesselEntscheiden += 1;
  }
  return {
    anzahl,
    laeufe,
    fuehrenderGewinnt,
    letzterGewinnt,
    abstandMittel: Math.round((abstand / laeufe) * 10) / 10,
    drehtLetzte,
    schluesselEntscheiden,
  };
}

function kategorien(anzahl: number, laeufe: number): string {
  const summe: Record<string, { spiele: number; schwach: number; unentschieden?: number }> = {};
  const schwachId = "p:sim-a";
  for (let keim = 1; keim <= laeufe; keim += 1) {
    const lauf = partie(keim, anzahl);
    for (const m of lauf.minispiele) {
      const eintrag = (summe[m.kategorie] = summe[m.kategorie] ?? { spiele: 0, schwach: 0 });
      eintrag.spiele += 1;
      if (m.gewinner === schwachId) eintrag.schwach += 1;
      else if (m.gewinner === "unentschieden") eintrag.unentschieden = (eintrag.unentschieden ?? 0) + 1;
    }
  }
  return Object.entries(summe)
    .map(([name, wert]) => {
      const p = wert.schwach / wert.spiele;
      const streuung = Math.sqrt(p * (1 - p)) * 100;
      const entschieden = wert.spiele - (wert.unentschieden ?? 0);
      const q = entschieden > 0 ? wert.schwach / entschieden : 0;
      return `${name}: ${wert.spiele} Spiele, entschieden ${entschieden}, Schwächerer gewinnt ${(p * 100).toFixed(1)} % (ohne Gleichstand ${(q * 100).toFixed(1)} %), Gleichstand ${wert.unentschieden ?? 0}, Streuung ±${streuung.toFixed(0)} Punkte`;
    })
    .join("\n");
}

function main(): void {
  const laeufe = Number(process.argv[2] ?? 100);
  const detail = partie(1, 2);
  console.log(`\nPartie mit Keim 1, zwei Spieler\n`);
  console.log("Runde | Ada Taler/Schl./Karten | Bo Taler/Schl./Karten | Führend");
  for (const r of detail.runden) {
    const zellen = Object.keys(r.taler).map((n) => `${r.taler[n]}/${r.schluessel[n]}/${r.karten[n]}`);
    console.log(`${r.runde} | ${zellen.join(" | ")} | ${r.fuehrend.join(", ")}`);
  }
  console.log(`\nEndstand: ${JSON.stringify(detail.ende.taler)} · Plätze ${detail.ende.plaetze.join(" > ")}`);

  const zahlen = process.env.FP_ONLY ? [Number(process.env.FP_ONLY)] : [2, 3, 4];
  const reihen = zahlen.map((anzahl) => messen(anzahl, laeufe));
  console.log(`\n${laeufe} Läufe je Spielerzahl`);
  console.log("Spieler | Führender nach R2 gewinnt | Letzter gewinnt | Abstand vor letzter Runde | letzte Runde dreht | Schlüssel entscheiden");
  for (const r of reihen) {
    console.log(
      `${r.anzahl} | ${prozent(r.fuehrenderGewinnt, r.laeufe)} | ${prozent(r.letzterGewinnt, r.laeufe)} | ${r.abstandMittel} Taler | ${prozent(r.drehtLetzte, r.laeufe)} | ${prozent(r.schluesselEntscheiden, r.laeufe)}`,
    );
  }

  console.log("\nMinispiele je Kategorie (2 Spieler)");
  console.log(kategorien(2, laeufe));
}

if (process.argv[1]?.endsWith("partiefahrt.ts")) main();
