import Link from "next/link";
import { notFound } from "next/navigation";
import FamiliePartyPad from "@/components/familieparty/FamiliePartyPad";
import PadLive from "./PadLive";
import FamiliePartyTv from "@/components/familieparty/FamiliePartyTv";
import { publicRoom } from "@/lib/games/engine";
import { familiepartyTvZollAction } from "@/lib/gameActions";
import type { FamiliePartyRoom } from "@/lib/games/types";
import { addPlayer, getRoom, mutateRoom, openRoom, startGame } from "@/lib/games/runtime";
import { EREIGNIS_KARTEN } from "@/lib/familieparty/ereignis-karten";
import {
  buyFamiliePartyItem,
  chooseFamiliePartyJunction,
  decideFamiliePartyZoll,
  useFamiliePartyItem,

  familiePartyFinaleRanking,
  playHandCard,
  resolveFamiliePartyField,
  rollFamilieParty,
  startFamiliePartyFinale,
  startFamiliePartyMinigame,
} from "@/lib/familieparty/logic";
import { CITY_FIELDS } from "@/lib/familieparty/board";
import { advanceLiveDuel, createLiveDuel, duelDeadline } from "@/lib/familieparty/duell-live";
import { berechneAuszeichnungen } from "@/lib/familieparty/auszeichnungen";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";
import { FAMILY_MINIGAME_MODULES } from "@/lib/familieparty/minigames/games";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: ein echter Raum ohne Login, damit TV und Handy
 * zusammen prüfbar sind. In der Produktion gibt es diese Seite nicht.
 *
 * `/dev/familieparty?only=tv` zeigt nur die Bühne, `?a=roll` würfelt,
 * `?a=field` löst das Feld aus, `?a=aussetzen` legt eine Aussetz-Karte vor.
 */
type DevStore = typeof globalThis & { __fpDevCode?: string };
const store = globalThis as DevStore;

const SPIELER = [
  { id: "p:ada", name: "Ada", guest: false },
  { id: "p:bo", name: "Bo", guest: false },
  { id: "p:cy", name: "Cy", guest: false },
  { id: "p:di", name: "Di", guest: false },
  { id: "p:em", name: "Em", guest: false },
  { id: "p:fo", name: "Fo", guest: false },
];

async function devHandAction(input: {
  code: string;
  cardId: string;
  targetId: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  "use server";
  let fehler: string | null = null;
  const next = mutateRoom(String(input.code ?? ""), (room) => {
    if (room.game !== "familieparty") {
      fehler = "Kein FamilieParty-Raum.";
      return room;
    }
    const spieler = room.players[room.turnIndex]?.id;
    if (!spieler) {
      fehler = "Keine Person am Zug.";
      return room;
    }
    try {
      return playHandCard(
        room,
        spieler,
        String(input.cardId ?? ""),
        { targetId: input.targetId ?? null },
        Date.now(),
      );
    } catch (error) {
      fehler = error instanceof Error ? error.message : "Die Karte geht gerade nicht.";
      return room;
    }
  });
  if (!next) return { ok: false, error: "Der Raum ist nicht mehr da." };
  return fehler ? { ok: false, error: fehler } : { ok: true };
}

async function devKaufAction(formData: FormData): Promise<void> {
  "use server";
  const code = String(formData.get("code") ?? "");
  const item = String(formData.get("item") ?? "");
  mutateRoom(code, (room) => {
    if (room.game !== "familieparty") return room;
    try {
      return buyFamiliePartyItem(room, "p:ada", item, Date.now());
    } catch {
      return room;
    }
  });
}

async function devItemAction(formData: FormData): Promise<void> {
  "use server";
  const code = String(formData.get("code") ?? "");
  const item = String(formData.get("item") ?? "");
  const value = Number(formData.get("value"));
  const route = String(formData.get("route") ?? "") === "main" ? "main" : "shortcut";
  mutateRoom(code, (room) => {
    if (room.game !== "familieparty") return room;
    try {
      return useFamiliePartyItem(room, "p:ada", item, Date.now(), {
        ...(Number.isFinite(value) && value > 0 ? { value } : {}),
        targetId: String(formData.get("target") ?? "") || undefined,
        text: String(formData.get("text") ?? ""),
        route,
      });
    } catch {
      return room;
    }
  });
}

function dieRandom(die: number): () => number {
  return () => (die - 0.5) / 6;
}

function neuenRaum(anzahl = 6, sofort = true, dauer = 20): string {
  const spieler = SPIELER.slice(0, Math.max(2, Math.min(6, anzahl)));
  const room = openRoom("familieparty", spieler[0], {
    maxPlayers: spieler.length,
    familieparty: { durationMin: dauer },
  });
  for (const teilnehmer of spieler.slice(1)) addPlayer(room.code, teilnehmer);
  if (sofort) startGame(room.code, spieler[0].id);
  store.__fpDevCode = room.code;
  return room.code;
}

export default async function DevFamiliePartyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // Nur für Testläufe: FP_DEV_ROUTE=1 öffnet die Seite auch im Bau, nie im Betrieb.
  if (process.env.NODE_ENV === "production" && process.env.FP_DEV_ROUTE !== "1") notFound();

  const params = await searchParams;
  const aktion = typeof params.a === "string" ? params.a : null;
  const only = typeof params.only === "string" ? params.only : null;
  const anzahl = Number(typeof params.spieler === "string" ? params.spieler : 6);
  const sofort = params.lobby !== "1";
  const dauer = Number(typeof params.dauer === "string" ? params.dauer : 20);
  const spielWunsch = typeof params.spiel === "string" ? params.spiel : "glockentakt";
  const mitWahl = params.wahl === "1";

  const codeParam = typeof params.code === "string" ? params.code.replace(/\D/g, "").slice(0, 6) : "";
  let code: string;
  if (codeParam && getRoom(codeParam)) {
    code = codeParam;
  } else {
    code = store.__fpDevCode ?? neuenRaum(anzahl, sofort, dauer);
    if (params.neu === "1" || !getRoom(code)) code = neuenRaum(anzahl, sofort, dauer);
  }
  if (aktion === "start") {
    const room = getRoom(code);
    if (room?.phase === "lobby") startGame(code, room.hostId);
  }

  const jetzt = Date.now();
  if (aktion) {
    const room = getRoom(code);
    if (room && room.game === "familieparty") {
      const spieler = room.players[room.turnIndex]?.id ?? room.hostId;
      mutateRoom(code, (current) => {
        const fp = current as FamiliePartyRoom;
        try {
          if (aktion === "shop") {
            // Ada am Shopfeld, eigener Zug, genug Taler für einen Kauf.
            const next = structuredClone(fp);
            const shopFeld = CITY_FIELDS.find((feld) => feld.effect === "shop");
            const adaIndex = Math.max(
              0,
              next.players.findIndex((player) => player.id === "p:ada"),
            );
            next.turnIndex = adaIndex;
            if (shopFeld) next.positions["p:ada"] = shopFeld.id;
            next.phase = "wurf";
            next.phaseAt = 0;
            next.turnEndsAt = 0;
            next.turnStartedAt = 0;
            next.nextAt = null;
            next.junction = null;
            next.minigame = null;
            next.duel = null;
            next.zoll = null;
            next.encounter = null;
            next.lastField = null;
            next.lastMove = null;
            next.lastRoll = null;
            next.coins["p:ada"] = 20;
            next.lastShopRound = {};
            return next;
          }
          if (aktion === "runde") {
            // Rundenwechsel für den Beleg: Runde hochzählen, Zugperson bleibt.
            const next = structuredClone(fp);
            next.round = Math.min(next.totalRounds, next.round + 1);
            next.minigame = null;
            next.duel = null;
            next.phase = "wurf";
            next.nextAt = null;
            return next;
          }
          if (aktion === "letzte") {
            // Letzte Runde für den Beleg: Runde auf das Ende setzen.
            const next = structuredClone(fp);
            next.round = next.totalRounds;
            next.minigame = null;
            next.duel = null;
            next.phase = "wurf";
            next.nextAt = null;
            return next;
          }
          if (aktion === "minigame") {
            // Runde BC: eine Bühne gezielt prüfen, ohne auf den Kartenstapel zu warten.
            const next = structuredClone(fp);
            next.phase = "feld";
            next.duel = null;
            next.minigame = null;
            next.finale = null;
            next.nextAt = null;
            next.minigameRound = next.round;
            return startFamiliePartyMinigame(
              next,
              "dev",
              Date.now(),
              Math.random,
              "feld",
              spielWunsch as FamilyMinigameId,
              { practice: mitWahl, choice: mitWahl },
            );
          }
          if (aktion === "roll" && fp.phase === "wurf") {
            return rollFamilieParty(fp, spieler, Date.now(), dieRandom(3));
          }
          if (aktion === "field" && fp.phase === "feld" && !fp.minigame && !fp.junction) {
            return resolveFamiliePartyField(fp, spieler, Date.now());
          }
          if (aktion === "zoll") {
            // Auf das Feld vor dem Neckarsteg-Zoll stellen und mit Wurf 1 landen.
            const zollIndex = CITY_FIELDS.findIndex((feld) => feld.id === "local-scheuerberg");
            const davor = CITY_FIELDS[Math.max(0, zollIndex - 1)];
            const next = structuredClone(fp);
            next.positions[spieler] = davor.id;
            next.routeChoices[spieler] = "main";
            next.phase = "wurf";
            next.junction = null;
            next.minigame = null;
            return rollFamilieParty(next, spieler, Date.now(), dieRandom(1));
          }
          if ((aktion === "zoll-open" || aktion === "zoll-zu") && fp.zoll) {
            return decideFamiliePartyZoll(
              fp,
              fp.zoll.playerId,
              aktion === "zoll-open",
              Date.now(),
            );
          }
          if (aktion === "gabelung-neckarsteg" || aktion === "gabelung-wartberg") {
            // Für den Lesetest: exakt auf die Gabelung setzen, ohne Aufwind.
            const next = structuredClone(fp);
            next.leaderIds = [spieler];
            next.positions[spieler] =
              aktion === "gabelung-neckarsteg" ? "local-weindorf" : "schluesselfund-golden";
            next.routeChoices[spieler] = "main";
            next.phase = "wurf";
            next.junction = null;
            next.minigame = null;
            return rollFamilieParty(
              next,
              spieler,
              Date.now(),
              dieRandom(1),
            );
          }
          if (aktion.startsWith("feld-")) {
            // Drei Felder mit unterschiedlicher Wirkung für den Screenshot.
            const vor =
              aktion === "feld-schluessel"
                ? "local-marktplatz"
                : aktion === "feld-taler"
                  ? "local-museum"
                  : "local-audi-forum";
            const next = structuredClone(fp);
            for (const player of next.players) next.coins[player.id] = 10;
            next.positions[spieler] = vor;
            next.routeChoices[spieler] = "main";
            next.phase = "wurf";
            next.junction = null;
            next.minigame = null;
            next.zoll = null;
            next.encounter = null;
            next.duel = null;
            return rollFamilieParty(next, spieler, Date.now(), dieRandom(1));
          }
          if (aktion === "duell" || aktion === "duell-sieg") {
            // Live-Duell für die Screenshots: Runde 1, Signal schon sichtbar.
            const next = structuredClone(fp);
            const ziel = next.players.find((player) => player.id !== spieler)?.id;
            if (!ziel) return current;
            next.turnIndex = Math.max(0, next.players.findIndex((player) => player.id === spieler));
            next.phase = "feld";
            next.phaseAt = 0;
            next.turnEndsAt = 0;
            next.junction = null;
            next.minigame = null;
            next.zoll = null;
            next.encounter = null;
            next.handReveal = null;
            for (const player of next.players) next.coins[player.id] = 10;
            next.positions[spieler] = "duell-neckar";
            const basis = createLiveDuel(spieler, ziel, 2, 6, jetzt, () => 0.5);
            basis.games = ["reaktion", "folge", "takt"];
            basis.ready = { [spieler]: true, [ziel]: true };
            basis.phase = "countdown";
            basis.countdownEndsAt = jetzt + 1;
            const gestartet = advanceLiveDuel(basis, jetzt + 1, () => 0.5).duel;
            gestartet.games = ["reaktion", "folge", "takt"];
            if (gestartet.current) {
              gestartet.current.signalAt = jetzt - 100;
              gestartet.current.endsAt = jetzt + 6_000;
            }
            gestartet.lastSeen = { [spieler]: jetzt, [ziel]: jetzt };
            if (aktion === "duell-sieg") {
              gestartet.phase = "entschieden";
              gestartet.wins = { [spieler]: 2, [ziel]: 1 };
              gestartet.winnerId = spieler;
              gestartet.loserId = ziel;
              gestartet.outcome = "sieger";
              gestartet.endEndsAt = jetzt + 60_000;
              gestartet.message = `${next.players.find((player) => player.id === spieler)?.name ?? "Jemand"} gewinnt das Duell und erhält 2 Taler.`;
            }
            next.duel = gestartet;
            next.nextAt = duelDeadline(gestartet);
            return next;
          }
          if (aktion === "hand" || aktion === "hand-arm" || aktion === "hand-reveal") {
            // Drei Karten auf die Hand und einen ruhigen Wurfzug für den Beleg.
            const next = structuredClone(fp);
            next.turnIndex = Math.max(0, next.players.findIndex((player) => player.id === spieler));
            next.phase = "wurf";
            next.phaseAt = 0;
            next.turnEndsAt = 0;
            next.nextAt = null;
            next.junction = null;
            next.minigame = null;
            next.zoll = null;
            next.encounter = null;
            next.duel = null;
            next.handReveal = null;
            next.coins[spieler] = 10;
            next.hand[spieler] = ["rennen-hafenlauf", "schluessel-museum", "sonder-duell"];
            if (aktion === "hand-arm") {
              next.coins[spieler] = 0;
              return next;
            }
            if (aktion === "hand") return next;
            return playHandCard(next, spieler, "schluessel-museum", {}, Date.now());
          }
          if (aktion === "junction" && fp.phase === "gabelung") {
            const ziel = fp.junction?.options[0]?.to;
            return ziel ? chooseFamiliePartyJunction(fp, spieler, ziel, Date.now()) : current;
          }
          if (aktion === "finale") {
            return startFamiliePartyFinale(fp, Date.now(), () => 0.5);
          }
          if (aktion === "ergebnis") {
            // Fertige Endrangliste für den TV-Beleg. Das Finale liefert die
            // öffentlichen Ergebniszeilen; die Auszeichnungen bleiben aus.
            const next = structuredClone(fp);
            next.players.forEach((player, index) => {
              next.keys[player.id] = { haus: Math.max(0, 5 - index), golden: 0, rostig: 0 };
              next.coins[player.id] = 20 - index * 2;
              next.positions[player.id] = CITY_FIELDS[Math.max(0, 12 - index * 2)]?.id ?? "local-museum";
            });
            const gestartet = startFamiliePartyFinale(next, Date.now(), () => 0.5);
            if (!gestartet.finale) return current;
            gestartet.finale.attempts = gestartet.players.map((player, index) => ({
              playerId: player.id,
              gate: gestartet.finale?.gate ?? 0,
              at: Date.now(),
              hit: true,
              offsetMs: 100 + index * 30,
              auto: false,
              retry: false,
            }));
            gestartet.finale.status = "ergebnis";
            const ranking = familiePartyFinaleRanking(gestartet);
            const sieger = ranking[0];
            if (!sieger) return current;
            gestartet.finale.result = {
              rows: [],
              winnerIds: [sieger.playerId],
              winnerNames: [sieger.name],
              solution: `Schleuse Horkheim: ${sieger.name} gewinnt.`,
            };
            gestartet.phase = "ergebnis";
            gestartet.finished = true;
            gestartet.phaseAt = Date.now();
            gestartet.nextAt = null;
            gestartet.turnEndsAt = 0;
            gestartet.awards = [];
            gestartet.winnerIds = [sieger.playerId];
            gestartet.lastEvent = gestartet.finale.result.solution;
            return gestartet;
          }
          if (aktion === "auszeichnung") {
            // Fertige Siegerehrung für den TV-Beleg: sechs Auszeichnungen,
            // die erste steht 2,5 Sekunden groß im Bild.
            const next = structuredClone(fp);
            next.phase = "ergebnis";
            next.finished = true;
            next.phaseAt = Date.now();
            next.nextAt = null;
            next.turnEndsAt = 0;
            next.junctionEndsAt = 0;
            next.turnIdleEndsAt = 0;
            next.minigame = null;
            next.duel = null;
            next.finale = null;
            next.awards = berechneAuszeichnungen(
              next.players.map((player, index) => ({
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
            next.lastEvent = "Siegerehrung: sechs Auszeichnungen.";
            return next;
          }
          if (aktion === "aussetzen") {
            // Echte Karte: vor dem Ereignisfeld parken, Karte 6 ziehen, Wurf 1.
            const index = EREIGNIS_KARTEN.findIndex((karte) => karte.wirkung === "aussetzen");
            const next = structuredClone(fp);
            next.positions[spieler] = 7;
            next.routeChoices[spieler] = "main";
            next.eventDeckIndex = index;
            next.phase = "wurf";
            next.junction = null;
            const nachWurf = rollFamilieParty(next, spieler, Date.now(), dieRandom(1));
            // Die Glücksrunde des Ereignisfelds ist hier nicht der Zweck.
            nachWurf.minigame = null;
            return nachWurf;
          }
        } catch {
          return current;
        }
        return current;
      });
    }
  }

  const room = getRoom(code);
  if (!room || room.game !== "familieparty") return <p>Kein Raum.</p>;
  const frisch = getRoom(code) ?? room;
  const now = Date.now();

  const tv = (
    <FamiliePartyTv
      code={code}
      initial={publicRoom(frisch, "tv", now)}
      debug={params.debug === "1"}
    />
  );
  if (only === "wahl") {
    // Nur für den Beleg: welche drei Karten liegen, mit Namen. Der Betrieb sieht nur Formen.
    const wahl = (frisch as FamiliePartyRoom).minigame;
    return (
      <pre id="wahl" style={{ fontSize: 18, padding: 16 }}>
        {JSON.stringify({
          code,
          status: wahl?.status ?? null,
          chooser: wahl?.chooserId ?? null,
          game: wahl ? FAMILY_MINIGAME_MODULES[wahl.gameId].title : null,
          choices: (wahl?.choices ?? []).map((choice) => ({
            gameId: choice.gameId,
            title: FAMILY_MINIGAME_MODULES[choice.gameId].title,
            form: String(choice.form),
          })),
        })}
      </pre>
    );
  }
  if (only === "tv") return <div data-view="tv">{tv}</div>;
  if (only === "pad") {
    const me = typeof params.me === "string" && frisch.players.some((player) => player.id === params.me)
      ? params.me
      : "p:ada";
    return (
      <PadLive
        code={code}
        initial={publicRoom(frisch, "play", now, me)}
        meId={me}
        handAction={devHandAction}
        buyAction={devKaufAction}
        useItemAction={devItemAction}
      />
    );
  }

  return (
    <main style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 420px", gap: 12, padding: 8 }}>
      <div data-view="tv">{tv}</div>
      <div>
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 16 }}>
          <Link href="?a=roll">würfeln</Link>
          <Link href="?a=shop">Shop (Ada)</Link>
          <Link href="?a=field">Feld</Link>
          <Link href="?a=junction">Weg</Link>
          <Link href="?a=aussetzen">Aussetzen</Link>
          <Link href="?a=duell">Duell</Link>
          <Link href="?a=duell-sieg">Duell-Sieg</Link>
          <Link href="?a=hand">Kartenhand</Link>
          <Link href="?a=hand-reveal">Karte ausspielen</Link>
          <Link href="?a=feld-taler">Feld Taler</Link>
          <Link href="?a=feld-schluessel">Feld Schlüssel</Link>
          <Link href="?a=feld-shop">Feld Shop</Link>
          <Link href="?a=gabelung-neckarsteg">Gabelung Neckarsteg</Link>
          <Link href="?a=gabelung-wartberg">Gabelung Wartberg</Link>
          <Link href="?a=zoll">Zoll</Link>
          <Link href="?a=zoll-open">Zoll öffnen</Link>
          <Link href="?a=zoll-zu">Zoll kassieren</Link>
          <Link href="?a=minigame&spiel=schleusenwaerter">Bühne Schleuse</Link>
          <Link href="?a=minigame&spiel=glockentakt">Bühne Glocken</Link>
          <Link href="?a=minigame&spiel=basstakt">Bühne Bass</Link>
          <Link href="?a=minigame&spiel=blitzduell">Bühne Blitz</Link>
          <Link href="?a=minigame&spiel=blindstopp">Bühne Blind</Link>
          <Link href="?a=runde">Rundenwechsel</Link>
          <Link href="?a=letzte">Letzte Runde</Link>
          <Link href="?a=ergebnis">Ergebnis</Link>
          <Link href="?neu=1">neuer Raum</Link>
        </p>
        <FamiliePartyPad
          room={publicRoom(frisch, "play", now, "p:ada")}
          meId="p:ada"
          isHost
          code={code}
          zollAction={familiepartyTvZollAction}
          handAction={devHandAction}
          buyAction={devKaufAction}
          useItemAction={devItemAction}
        />
      </div>
    </main>
  );
}
