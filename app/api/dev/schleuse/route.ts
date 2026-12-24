/**
 * Nur für die lokale Belegrunde: legt einen echten FamilieParty-Raum mit vier
 * simulierten Personen an und spielt über dieselben Serverfunktionen wie das
 * Handy. In Produktion gibt es diese Route nicht.
 */
import {
  decideFamiliePartyPractice,
  inputFamiliePartyMinigame,
  practiceFamiliePartyMinigame,
  startFamiliePartyMinigame,
} from "@/lib/familieparty/logic";
import { startRoom } from "@/lib/games/engine";
import { addPlayer, mutateRoom, openRoom, viewRoom } from "@/lib/games/runtime";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";

export const dynamic = "force-dynamic";

const PLAYERS = [
  { id: "p:sim-1", name: "Anna" },
  { id: "p:sim-2", name: "Bernd" },
  { id: "p:sim-3", name: "Clara" },
  { id: "p:sim-4", name: "David" },
];

function blocked() {
  return Response.json({ error: "Das geht nur lokal. Öffne die Seite am Server." }, { status: 404 });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return blocked();
  const body = (await request.json().catch(() => ({}))) as {
    op?: string;
    code?: string;
    playerId?: string;
    action?: "hold" | "release";
    practice?: boolean;
    game?: FamilyMinigameId;
  };

  if (body.op === "aufbau") {
    const room = openRoom(
      "familieparty",
      { id: PLAYERS[0].id, name: PLAYERS[0].name, guest: false },
      { familieparty: { mode: "family", durationMin: 15, maxPlayers: 4 } },
    );
    for (const player of PLAYERS.slice(1)) {
      addPlayer(room.code, { id: player.id, name: player.name, guest: false });
    }
    const started = mutateRoom(room.code, (current) => {
      if (current.game !== "familieparty") return current;
      // Die Testbühne ist ein echter, gestarteter Raum; sonst zeigt der TV die Lobby.
      const running = startRoom(current, current.hostId, Date.now()) as typeof current;
      if (body.practice) {
        // Angebot und Entscheidung liegen in der Vergangenheit, die Proberunde läuft.
        const offered = startFamiliePartyMinigame(
          running,
          "event",
          Date.now() - 14_000,
          () => 0.37,
          "feld",
          body.game ?? "schleuse-horkheim",
          { practice: true },
        );
        return decideFamiliePartyPractice(offered, current.hostId, "ueben", Date.now() - 8_500);
      }
      // 8,2 s zurück: Wetten und Countdown sind durch, die Aufgabe läuft.
      return startFamiliePartyMinigame(
        running,
        "event",
        Date.now() - 8_200,
        () => 0.37,
        "feld",
        body.game ?? "schleuse-horkheim",
      );
    });
    if (!started) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 500 });
    return Response.json({ code: room.code, players: PLAYERS });
  }

  if (body.op === "force" && body.code && body.game) {
    const next = mutateRoom(body.code, (room) => {
      if (room.game !== "familieparty" || room.minigame || room.duel) return room;
      const running = room.phase === "lobby"
        ? startRoom(room, room.hostId, Date.now()) as typeof room
        : room;
      return startFamiliePartyMinigame(
        running,
        "event",
        Date.now(),
        () => 0.37,
        "feld",
        body.game,
      );
    });
    return Response.json({
      ok: Boolean(next && "minigame" in next && next.minigame),
      game: next && "minigame" in next ? next.minigame?.gameId : null,
    });
  }

  if (body.op === "eingabe" && body.code && body.playerId && body.action) {
    const next = mutateRoom(body.code, (room) => {
      if (room.game !== "familieparty") return room;
      try {
        return inputFamiliePartyMinigame(room, body.playerId!, { kind: body.action! }, Date.now());
      } catch {
        return room;
      }
    });
    return Response.json({ ok: Boolean(next) });
  }

  if (body.op === "praxis-weiter" && body.code) {
    const next = mutateRoom(body.code, (room) => {
      if (room.game !== "familieparty") return room;
      try {
        return practiceFamiliePartyMinigame(room, room.hostId, "ueberspringen", Date.now());
      } catch {
        return room;
      }
    });
    return Response.json({ ok: Boolean(next) });
  }

  return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
}

export async function GET(request: Request) {
  if (process.env.NODE_ENV === "production") return blocked();
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const view = url.searchParams.get("view") === "tv" ? "tv" : "play";
  const player = url.searchParams.get("player");
  const room = viewRoom(code, view, player);
  if (!room) return Response.json({ error: "Der Raum fehlt. Starte eine neue Runde." }, { status: 404 });
  return Response.json(room, { headers: { "Cache-Control": "no-store" } });
}
