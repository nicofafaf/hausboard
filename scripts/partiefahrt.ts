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
  { id: "p:sim-b", name: "Bo", fertigkeit: 0.7 },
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

export type Lauf = {
  keim: number;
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
  const spieler = SPIELER.slice(0, anzahl);
  const erst = spieler[0];
  const raum = openRoom("familieparty", { id: erst.id, name: erst.name, guest: false }, { maxPlayers: spieler.length, familieparty: { durationMin: 20 } });
  const code = raum.code;
  for (const s of spieler.slice(1)) addPlayer(code, { id: s.id, name: s.name, guest: false });
  startGame(code, raum.hostId);

  let t = Date.now();
  const runden: RundenZeile[] = [];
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

    // Minispiel: beide Spieler geben mit ihrer Fertigkeit Eingaben ab.
    const mini = room.minigame;
    if (mini && mini.status === "lauf" && mini.run) {
      for (const s of spieler) {
        if (!mini.ranking.includes(s.id)) continue;
        const eingaben = Math.round(2 + s.fertigkeit * 6);
        for (let i = 0; i < eingaben; i += 1) {
          room = (mutateRoom(code, (r) => {
            try {
              return inputFamiliePartyMinigame(r as FamiliePartyRoom, s.id, { kind: "tap" }, t, "phone");
            } catch {
              return r;
            }
          }) ?? room) as FamiliePartyRoom;
          t += 120;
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

  const ende = stand(room);
  const ergebnis = (room as unknown as { result?: { rows: { name: string }[] } }).result;
  const plaetze = ergebnis?.rows.map((r) => r.name) ?? [...room.players].map((p) => p.name).sort((a, b) => (ende.taler[b] ?? 0) - (ende.taler[a] ?? 0));
  const sieger = ergebnis?.rows[0]?.name ?? plaetze[0];

  return { keim, runden, ende: { taler: ende.taler, schluessel: ende.schluessel, plaetze }, fuehrendNachRunde2: standNachRunde2, sieger };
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

  const reihen = [2, 3, 4].map((anzahl) => messen(anzahl, laeufe));
  console.log(`\n${laeufe} Läufe je Spielerzahl`);
  console.log("Spieler | Führender nach R2 gewinnt | Letzter gewinnt | Abstand vor letzter Runde | letzte Runde dreht | Schlüssel entscheiden");
  for (const r of reihen) {
    console.log(
      `${r.anzahl} | ${prozent(r.fuehrenderGewinnt, r.laeufe)} | ${prozent(r.letzterGewinnt, r.laeufe)} | ${r.abstandMittel} Taler | ${prozent(r.drehtLetzte, r.laeufe)} | ${prozent(r.schluesselEntscheiden, r.laeufe)}`,
    );
  }
}

if (process.argv[1]?.endsWith("partiefahrt.ts")) main();
