import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import RoomController from "@/components/games/RoomController";
import Welcome from "@/components/Welcome";
import { getViewer } from "@/lib/auth";
import { addPlayer, getRoom } from "@/lib/games/runtime";
import { publicRoom } from "@/lib/games/engine";
import { GAMES, isGameId } from "@/lib/games/types";

export const dynamic = "force-dynamic";

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ game: string; code: string }>;
  searchParams: Promise<{ name?: string }>;
}) {
  const { game, code } = await params;
  if (!isGameId(game)) notFound();

  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const room = getRoom(code);
  if (!room) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">Spiele</p>
          <h1 className="hero__title">Raum beendet</h1>
          <p className="hero__meta">
            Diesen Raum gibt es nicht mehr. Räume verschwinden nach zwei Stunden ohne Aktivität.
          </p>
        </section>
        <Link className="btn" href="/spiele">
          Zurück zum Spiele-Hub
        </Link>
      </div>
    );
  }
  if (room.game !== game) redirect(`/spiele/${room.game}/${code}`);

  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const guest = viewer.kind === "guest";
  const paramsName = (await searchParams).name?.trim().slice(0, 20);
  const existing = room.players.find((player) => player.id === meId);

  if (!existing && guest && !paramsName) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">{GAMES[game].title}</p>
          <h1 className="hero__title">Wie heißt du?</h1>
          <p className="hero__meta">
            Nur ein Vorname für die Anzeige am TV. Keine Anmeldung, keine Familien-Daten.
          </p>
        </section>
        <form method="get" className="joinform">
          <input
            name="name"
            maxLength={20}
            defaultValue="Gast"
            aria-label="Name für die Runde"
            required
          />
          <button type="submit" className="btn">
            Mitspielen
          </button>
        </form>
      </div>
    );
  }

  if (!existing) {
    const name = guest ? paramsName || "Gast" : viewer.name;
    try {
      addPlayer(code, { id: meId, name, guest });
    } catch {
      // Runde läuft bereits – unten steht dann der Hinweis.
    }
  }

  const current = getRoom(code) ?? room;
  const me = current.players.find((player) => player.id === meId);

  if (!me) {
    return (
      <div className="page">
        <section className="hero">
          <p className="eyebrow">{GAMES[current.game].title}</p>
          <h1 className="hero__title">Runde läuft bereits</h1>
          <p className="hero__meta">
            Du kannst erst nach der Auswertung wieder einsteigen. Die Gastgeber-Person startet
            dann eine neue Runde.
          </p>
        </section>
        <Link className="btn" href="/spiele">
          Zurück zum Spiele-Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="page page--game">
      <RoomController
        code={code}
        initial={publicRoom(current, "play")}
        meId={meId}
        isGuest={guest}
        tvPath={`/spiele/${current.game}/${code}/tv`}
        joinPath={`/spiele/${current.game}/${code}`}
      />
    </div>
  );
}
