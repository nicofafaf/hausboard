/**
 * W13 P2: Nur für Prüfläufe (HAUSBOARD_TEST_DIALOGE=1). Legt über dieselben
 * Serverfunktionen wie der echte Ablauf einen FamilieParty-Raum an, startet ihn
 * und startet ein echtes Minispiel. Danach prüft das Prüfskript die echten
 * Seiten /spiele/familieparty/<code> (Handy) und /tv/familieparty?code=<code>
 * (TV) im English-Modus – ohne Testzustand in der URL. Im Betrieb: 404.
 */
import { startRoom } from "@/lib/games/engine";
import { addPlayer, mutateRoom, openRoom } from "@/lib/games/runtime";
import { startFamiliePartyMinigame } from "@/lib/familieparty/logic";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";

export const dynamic = "force-dynamic";

const PLAYERS = [
  { id: "p:nico", name: "Nico" },
  { id: "p:selina", name: "Selina" },
];

export async function POST(request: Request) {
  if (process.env.HAUSBOARD_TEST_DIALOGE !== "1") {
    return Response.json({ error: "Nicht gefunden." }, { status: 404 });
  }
  const body = (await request.json().catch(() => ({}))) as { game?: FamilyMinigameId; name?: string };
  const game = body.game ?? "schleuse-horkheim";
  const room = openRoom("familieparty", { ...PLAYERS[0]!, guest: false }, {
    maxPlayers: 4,
    familieparty: { mode: "family", durationMin: 15 },
  });
  for (const player of PLAYERS.slice(1)) addPlayer(room.code, { ...player, guest: false });
  const gestartet = mutateRoom(room.code, (current) => {
    if (current.game !== "familieparty") return current;
    const running = startRoom(current, current.hostId, Date.now()) as typeof current;
    // 8,2 s zurück: Wetten und Countdown sind durch, die Aufgabe läuft.
    return startFamiliePartyMinigame(running, "event", Date.now() - 8_200, () => 0.37, "feld", game);
  });
  if (!gestartet) return Response.json({ error: "Raum konnte nicht gestartet werden." }, { status: 500 });
  return Response.json({ code: room.code, game, players: PLAYERS });
}
