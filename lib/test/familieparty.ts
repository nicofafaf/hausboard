/**
 * W11 P1: Nur für Prüfläufe. Baut echte FamilieParty-Räume in laufenden und
 * tiefen Zuständen über die reinen Engines (Wurf, Gabelung, Zoll, Duell,
 * Finale, Ergebnis, Minispiel) und liefert die öffentliche Sicht für TV oder
 * Handy. Nur erreichbar, wenn der Prüfserver `HAUSBOARD_TEST_DIALOGE=1` setzt;
 * im Betrieb wird das Modul nicht benutzt.
 */
import { createRoom, joinRoom, startRoom, publicRoom } from "@/lib/games/engine";
import type { FamiliePartyRoom } from "@/lib/games/types";
import type { PublicRoom } from "@/lib/games/engine";
import { CITY_FIELDS } from "@/lib/familieparty/board";
import {
  familiePartyFinaleRanking,
  rollFamilieParty,
  startFamiliePartyFinale,
  startFamiliePartyMinigame,
} from "@/lib/familieparty/logic";
import { advanceLiveDuel, createLiveDuel, duelDeadline } from "@/lib/familieparty/duell-live";
import { berechneAuszeichnungen } from "@/lib/familieparty/auszeichnungen";
import type { LobbyView } from "@/lib/lobby/kinds";

export type FamiliePartyTestZustand =
  | "live"
  | "gabelung"
  | "zoll"
  | "duell"
  | "duell-ergebnis"
  | "duell-sieg"
  | "finale"
  | "ergebnis"
  | "lobby"
  | "minigame"
  | "zug"
  | "minigame-zweirad"
  | "minigame-heilbronn-schleuse"
  | "minigame-glocken"
  | "minigame-boot"
  | "minigame-turm"
  | "minigame-labor"
  | "minigame-horkheim"
  | "minigame-race"
  | "minigame-flagship"
  | "minigame-karte";

export const FAMILIEPARTY_TEST_ZUSTAENDE: readonly FamiliePartyTestZustand[] = [
  "live",
  "gabelung",
  "zoll",
  "duell",
  "duell-ergebnis",
  "duell-sieg",
  "finale",
  "ergebnis",
  "lobby",
  "minigame",
  "zug",
  "minigame-zweirad",
  "minigame-heilbronn-schleuse",
  "minigame-glocken",
  "minigame-boot",
  "minigame-turm",
  "minigame-labor",
  "minigame-horkheim",
  "minigame-race",
  "minigame-flagship",
  "minigame-karte",
];

/** W12 P1: Spiel-ID je Minispiel-Testzustand (Zustand → echte Engine-Karte). */
const MINIGAME_TEST_IDS: Record<string, string> = {
  minigame: "glockentakt",
  "minigame-zweirad": "zweirad-gang",
  "minigame-heilbronn-schleuse": "schleuse-waerter",
  "minigame-glocken": "glocken-takt",
  "minigame-boot": "boot-parcours",
  "minigame-turm": "turm-blick",
  "minigame-labor": "labor-mix",
  "minigame-horkheim": "schleuse-horkheim",
  "minigame-race": "hafenlauf",
  "minigame-flagship": "glockentakt",
  "minigame-karte": "karte-01-hafen-blitz",
};

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

function basis(code: string, now: number): { raum: FamiliePartyRoom; ids: string[] } {
  const namen = ["Nico", "Selina", "Lukas"];
  const spieler = namen.map((name, index) => ({
    id: `p:test-${name.toLowerCase()}`,
    name,
    guest: false,
    avatarSeed: name,
  }));
  let raum = createRoom("familieparty", spieler[0]!, code, now, {
    maxPlayers: spieler.length,
    familieparty: { durationMin: 20 },
  }) as FamiliePartyRoom;
  for (const person of spieler.slice(1)) {
    raum = joinRoom(raum, person, now) as FamiliePartyRoom;
  }
  return { raum, ids: spieler.map((person) => person.id) };
}

/** Baut einen echten Raum im gewünschten Zustand (nur Engine, ohne Laufzeit). */
export function familiepartyTestRaum(zustand: FamiliePartyTestZustand, now: number = Date.now()): {
  code: string;
  raum: FamiliePartyRoom;
  meId: string;
} {
  const code = "9170";
  const { raum: leer, ids } = basis(code, now);
  const [nico, selina, lukas] = ids;
  let raum = structuredClone(leer);

  if (zustand !== "lobby") {
    raum = startRoom(raum, nico!, now) as FamiliePartyRoom;
  }
  // Runde 2: der Rundenstart-Hinweis des Ablaufs (nur bei Runde 1) bleibt aus.
  raum.round = zustand === "lobby" ? 1 : 2;
  raum.nextAt = null;

  const setzeWerte = () => {
    raum.positions[nico!] = "local-museum";
    raum.positions[selina!] = "local-marktplatz";
    raum.positions[lukas!] = "local-audi-forum";
    raum.coins = { [nico!]: 14, [selina!]: 9, [lukas!]: 6 };
    raum.keys = {
      [nico!]: { haus: 2, golden: 1, rostig: 0 },
      [selina!]: { haus: 1, golden: 0, rostig: 1 },
      [lukas!]: { haus: 0, golden: 1, rostig: 0 },
    };
    raum.sterne = { [nico!]: 1, [selina!]: 0, [lukas!]: 0 };
    raum.leaderIds = [nico!];
    raum.inventory = { [nico!]: ["fahrkarte", "funkgeraet"], [selina!]: ["brezel"], [lukas!]: [] };
    raum.lastEvent = "Die Stadtkarte liegt bereit – die erste Person würfelt.";
  };

  if (zustand === "lobby") {
    setzeWerte();
    return { code, raum, meId: nico! };
  }

  setzeWerte();
  raum.phase = "wurf";
  raum.turnIndex = 0;
  raum.turnEndsAt = 0;
  raum.turnIdleEndsAt = 0;

  if (zustand === "live") {
    return { code, raum, meId: nico! };
  }

  // W12 P1: Zug-Sequenz am TV sichtbar halten (flottes Tempo, lange Serverfrist;
  // der Rahmen bleibt stehen, sobald die Folge durchgelaufen ist).
  if (zustand === "zug") {
    const start = CITY_FIELDS.findIndex((feld) => feld.id === "local-scala");
    const pfad = [1, 2, 3, 4].map((schritt) => (Math.max(0, start) + schritt) % CITY_FIELDS.length);
    raum.tempo = "flott";
    raum.turnStartedAt = now;
    raum.turnEndsAt = now + 60_000;
    raum.lastRoll = { playerId: nico!, die: 4, steps: 4, tailwind: false, free: false };
    raum.lastMove = {
      playerId: nico!,
      from: Math.max(0, start),
      to: pfad[pfad.length - 1]!,
      steps: 4,
      path: pfad,
      shortcut: null,
    };
    raum.lastField = {
      fieldId: CITY_FIELDS[pfad[pfad.length - 1]!]?.id ?? "local-museum",
      name: CITY_FIELDS[pfad[pfad.length - 1]!]?.name ?? "Museum",
      kind: "normal",
      quarter: "",
      text: "",
      key: null,
      reward: null,
      doubled: false,
      shortcut: null,
      coinDelta: 3,
      keyDelta: 0,
      gummiband: null,
      card: null,
    };
    return { code, raum, meId: nico! };
  }

  if (zustand === "gabelung") {
    raum.positions[nico!] = "local-weindorf";
    raum.routeChoices[nico!] = "main";
    raum.phase = "wurf";
    raum.junction = null;
    raum.minigame = null;
    const nach = rollFamilieParty(structuredClone(raum), nico!, now, dieRandom(1));
    if (nach.junction) {
      raum = nach;
    } else {
      raum.junction = {
        playerId: nico!,
        nodeId: "local-weindorf",
        remainingSteps: 1,
        options: [
          { to: "local-scala", label: "Scala", shortcut: false, cost: 0 },
          { to: "local-bukowski", label: "Bukowski", shortcut: true, cost: 2 },
        ],
      };
    }
    return { code, raum, meId: nico! };
  }

  if (zustand === "zoll") {
    const zollIndex = CITY_FIELDS.findIndex((feld) => feld.id === "local-scheuerberg");
    const davor = CITY_FIELDS[Math.max(0, zollIndex - 1)];
    raum.positions[nico!] = davor?.id ?? "local-scala";
    raum.routeChoices[nico!] = "main";
    raum.junction = null;
    raum.minigame = null;
    raum.zoll = null;
    raum.phase = "wurf";
    const nach = rollFamilieParty(structuredClone(raum), nico!, now, dieRandom(1));
    raum = nach.zoll ? nach : raum;
    if (!raum.zoll) {
      raum.zoll = { offen: null, playerId: nico!, name: "Nico", at: now, text: null };
      raum.phase = "feld";
      raum.lastEvent = "Zoll am Neckarsteg: Brücke öffnen oder Zoll kassieren.";
    }
    return { code, raum, meId: nico! };
  }

  if (zustand === "duell" || zustand === "duell-ergebnis" || zustand === "duell-sieg") {
    const ziel = selina!;
    raum.turnIndex = 0;
    raum.phase = "feld";
    raum.phaseAt = now;
    raum.turnEndsAt = 0;
    raum.junction = null;
    raum.minigame = null;
    raum.zoll = null;
    raum.encounter = null;
    raum.handReveal = null;
    raum.coins = { [nico!]: 10, [selina!]: 10, [lukas!]: 10 };
    raum.positions[nico!] = "duell-neckar";
    raum.positions[ziel] = "duell-neckar";
    const sicht = createLiveDuel(nico!, ziel, 2, 6, now, () => 0.5);
    sicht.games = ["reaktion", "folge", "takt"];
    sicht.ready = { [nico!]: true, [ziel]: true };
    sicht.phase = "countdown";
    sicht.countdownEndsAt = now + 1;
    const gestartet = advanceLiveDuel(sicht, now + 1, () => 0.5).duel;
    gestartet.games = ["reaktion", "folge", "takt"];
    gestartet.lastSeen = { [nico!]: now, [ziel]: now };
    if (zustand === "duell") {
      if (gestartet.current) {
        gestartet.current.signalAt = now - 100;
        gestartet.current.endsAt = now + 6_000;
      }
    } else if (zustand === "duell-ergebnis") {
      gestartet.phase = "ergebnis";
      gestartet.resultEndsAt = now + 2_800;
      if (gestartet.current) {
        gestartet.current.endsAt = now + 2_800;
        gestartet.current.winnerId = nico!;
        gestartet.current.draw = false;
        gestartet.current.scores = { [nico!]: 212, [ziel]: 248 };
      }
      gestartet.wins = { [nico!]: 1, [ziel!]: 0 };
      gestartet.message = "Runde 1: Herausforderer gewinnt.";
    } else {
      gestartet.phase = "entschieden";
      gestartet.wins = { [nico!]: 2, [ziel!]: 1 };
      gestartet.winnerId = nico!;
      gestartet.loserId = ziel!;
      gestartet.outcome = "sieger";
      gestartet.settled = true;
      gestartet.endEndsAt = now + 60_000;
      gestartet.message = `Nico gewinnt das Duell gegen Selina und erhält 2 Taler.`;
    }
    raum.duel = gestartet;
    raum.nextAt = duelDeadline(gestartet);
    raum.lastEvent = zustand === "duell" ? "Duell: Nico gegen Selina. Best of 3 um 2 Taler." : gestartet.message;
    return { code, raum, meId: nico! };
  }

  if (zustand === "finale") {
    raum.phase = "wurf";
    raum.minigame = null;
    raum.duel = null;
    raum.zoll = null;
    raum.junction = null;
    const mit = startFamiliePartyFinale(structuredClone(raum), now, () => 0.5);
    mit.finale!.windowStart = now + 200;
    mit.finale!.windowEnd = now + 700;
    mit.finale!.turnEndsAt = now + 4_000;
    mit.finale!.retryPending = false;
    mit.nextAt = now + 4_000;
    return { code, raum: mit, meId: nico! };
  }

  if (zustand === "ergebnis") {
    const mit = structuredClone(raum);
    mit.players.forEach((player, index) => {
      mit.keys[player.id] = { haus: Math.max(0, 5 - index), golden: 0, rostig: 0 };
      mit.coins[player.id] = 20 - index * 2;
      mit.sterne[player.id] = index === 0 ? 1 : 0;
      mit.positions[player.id] = CITY_FIELDS[Math.max(0, 12 - index * 2)]?.id ?? "local-museum";
    });
    const gestartet = startFamiliePartyFinale(mit, now, () => 0.5);
    if (gestartet.finale) {
      gestartet.finale.attempts = gestartet.players.map((player, index) => ({
        playerId: player.id,
        gate: gestartet.finale?.gate ?? 0,
        at: now,
        hit: true,
        offsetMs: 100 + index * 30,
        auto: false,
        retry: false,
      }));
      gestartet.finale.status = "ergebnis";
      const ranking = familiePartyFinaleRanking(gestartet);
      const sieger = ranking[0];
      if (sieger) {
        gestartet.finale.result = {
          rows: ranking,
          winnerIds: [sieger.playerId],
          winnerNames: [sieger.name],
          solution: `Schleuse Horkheim: ${sieger.name} gewinnt.`,
        };
        gestartet.awards = berechneAuszeichnungen(
          gestartet.players.map((player, index) => ({
            playerId: player.id,
            name: player.name,
            keys: [3, 2, 1][index] ?? 0,
            coins: [14, 11, 9][index] ?? 0,
            duelWins: [2, 1, 0][index] ?? 0,
            handCards: [4, 2, 1][index] ?? 0,
            distance: [18, 14, 11][index] ?? 0,
            comeback: [5, 0, 2][index] ?? 0,
          })),
        );
        gestartet.winnerIds = [sieger.playerId];
      }
    }
    gestartet.phase = "ergebnis";
    gestartet.finished = true;
    gestartet.phaseAt = now;
    gestartet.nextAt = null;
    gestartet.turnEndsAt = 0;
    gestartet.lastEvent = gestartet.finale?.result?.solution ?? "Siegerehrung";
    // Auszeichnungen und Boni nicht als Overlay: die Rangliste steht im Bild.
    gestartet.endBonuses = [];
    gestartet.endBonusesAt = null;
    return { code, raum: gestartet, meId: nico! };
  }

  // Minispiel: echte Glücksrunde auf dem Feld, Zustand Lauf.
  const mit = structuredClone(raum);
  mit.phase = "feld";
  mit.duel = null;
  mit.minigame = null;
  mit.finale = null;
  mit.nextAt = null;
  mit.minigameRound = mit.round;
  const spielId = MINIGAME_TEST_IDS[zustand] ?? "glockentakt";
  const start = now - 9_500;
  const gestartet = startFamiliePartyMinigame(mit, nico!, start, () => 0.42, "feld", spielId as never, {
    practice: false,
    choice: false,
  });
  if (zustand !== "minigame" && gestartet.minigame) {
    // W12 P1: Lauf statt Wetten, damit Aufgabe, Bühne und Handy-Steuerung sichtbar sind.
    gestartet.minigame.status = "lauf";
    gestartet.minigame.bettingEndsAt = start + 5_000;
    gestartet.nextAt = null;
  }
  return { code, raum: gestartet, meId: nico! };
}

/** Öffentliche Sicht für TV oder Handy (gleiche Engine wie im Betrieb). */
export function familiepartyTestSicht(
  zustand: FamiliePartyTestZustand,
  audience: "tv" | "play",
  now: number = Date.now(),
): { code: string; room: PublicRoom; meId: string } {
  const { code, raum, meId } = familiepartyTestRaum(zustand, now);
  return {
    code,
    room: publicRoom(raum, audience, now, audience === "play" ? meId : null),
    meId,
  };
}

/** W11 P1: Echte Lobby-Ansicht mit drei Spielern und zwei Geräten für den TV-Scan. */
export function lobbyTestSicht(now: number = Date.now()): LobbyView {
  return {
    code: "4821",
    kind: "spiel",
    title: "FamilieParty",
    status: "open",
    sessionId: "lobby-test",
    target: "/tv/familieparty",
    sessionKind: "remote",
    roomCode: "9170",
    createdAt: now,
    expiresAt: now + 60 * 60 * 1000,
    devices: [
      { id: "p:test-nico", name: "Nico", role: "spieler", roleLabel: "Spieler", teamId: null, teamName: null, online: true, isGuest: false },
      { id: "p:test-selina", name: "Selina", role: "spieler", roleLabel: "Spieler", teamId: null, teamName: null, online: true, isGuest: false },
      { id: "p:test-lukas", name: "Lukas", role: "zuschauer", roleLabel: "Zuschauer", teamId: null, teamName: null, online: true, isGuest: false },
    ],
    roles: ["spieler", "zuschauer", "fernbedienung"],
    activity: null,
    kopfgeld: null,
    nullstunde: null,
    schwarzmarkt: null,
    rounds: [3, 5, 7],
    turnOptions: [30, 45, 60],
    game: {
      code: "9170",
      title: "FamilieParty",
      href: "/familieparty",
      tvHref: "/tv/familieparty?code=9170",
      phase: "lobby",
    },
    version: "Test",
  };
}
