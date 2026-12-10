import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import "@/app/(shell)/shell.css";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import AvatarFigure from "@/components/avatar/AvatarFigure";
import { avatarWithStyles, resolveStyles } from "@/lib/characters/assets";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import RoomController from "@/components/spiele/RoomController";
import Welcome from "@/components/ui/Welcome";
import { clearGuestAvatarAction } from "@/lib/avatarActions";
import { getViewer } from "@/lib/auth";
import { loadPerson } from "@/lib/repo";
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
      <DetailPage
        title="Spiele"
        nav={AREA_NAV}
        activeHref="/bereich/spiele"
        back={{ href: "/bereich/spiele", label: "Spiele" }}
      >
        <section className="hero">
          <p className="eyebrow">Spiele</p>
          <h1 className="hero__title">Raum beendet</h1>
          <p className="hero__meta">
            Diesen Raum gibt es nicht mehr. Räume verschwinden nach zwei Stunden ohne Aktivität.
          </p>
        </section>
        <Link className="btn" href="/bereich/spiele">
          Zurück zum Spiele-Hub
        </Link>
      </DetailPage>
    );
  }
  if (room.game !== game) redirect(`/spiele/${room.game}/${code}`);

  const meId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const guest = viewer.kind === "guest";
  const paramsName = (await searchParams).name?.trim().slice(0, 20);
  const existing = room.players.find((player) => player.id === meId);

  if (!existing && guest && !paramsName) {
    return (
      <DetailPage
        title="Spiele"
        context={<p className="stage__day">{GAMES[game].title}</p>}
        nav={AREA_NAV}
        activeHref="/bereich/spiele"
        back={{ href: "/bereich/spiele", label: "Spiele" }}
      >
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
      </DetailPage>
    );
  }

  if (!existing) {
    const name = guest ? paramsName || "Gast" : viewer.name;
    // Die gespeicherte Figur zieht mit aufs Spielbrett.
    const person = viewer.kind === "family" ? await loadPerson(viewer.personId) : null;
    try {
      addPlayer(code, {
        id: meId,
        name,
        guest,
        avatarSeed: person?.avatarSeed ?? null,
        avatarStyles: resolveStyles(
          {
            body: person?.bodyStyle,
            hair: person?.hairStyle,
            beard: person?.beardStyle,
            brows: person?.browsStyle,
          },
          person?.avatarSeed,
        ),
      });
    } catch {
      // Runde läuft bereits – unten steht dann der Hinweis.
    }
  }

  const current = getRoom(code) ?? room;
  const me = current.players.find((player) => player.id === meId);

  if (!me) {
    return (
      <DetailPage
        title="Spiele"
        context={<p className="stage__day">{GAMES[current.game].title}</p>}
        nav={AREA_NAV}
        activeHref="/bereich/spiele"
        back={{ href: "/bereich/spiele", label: "Spiele" }}
      >
        <section className="hero">
          <p className="eyebrow">{GAMES[current.game].title}</p>
          <h1 className="hero__title">Runde läuft bereits</h1>
          <p className="hero__meta">
            Du kannst erst nach der Auswertung wieder einsteigen. Die Gastgeber-Person startet
            dann eine neue Runde.
          </p>
        </section>
        <Link className="btn" href="/bereich/spiele">
          Zurück zum Spiele-Hub
        </Link>
      </DetailPage>
    );
  }

  const isHost = current.hostId === meId;
  const guests = current.players.filter((player) => player.guest);

  return (
    <DetailPage
      title="Spiele"
      context={<p className="stage__day">{GAMES[current.game].title}</p>}
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele", label: "Spiele" }}
    >
      {current.phase === "lobby" ? (
        <section className="panel avatar-room" aria-label="Figuren">
          <div className="review__head">
            <h2 className="panel__title">Figuren</h2>
            <span className="review__label">für diesen Abend</span>
          </div>
          <div className="avatar-room__me">
            <AvatarFigure
              avatar={avatarWithStyles(me.avatarSeed, resolveStyles(me.avatarStyles, me.avatarSeed))}
              className="avatar-room__figure"
            />
            <div>
              <p className="panel__meta">
                {me.avatarSeed
                  ? "Deine Figur steht am TV auf dem Spielbrett."
                  : "Ohne Figur spielt die Initiale – beides ist in Ordnung."}
              </p>
              <Link className="btn" href={`/figur?code=${code}`}>
                {me.avatarSeed ? "Figur ändern" : "Figur erstellen"}
              </Link>
            </div>
          </div>

          {isHost && guests.length > 0 ? (
            <ul className="avatar-room__guests">
              {guests.map((player) => (
                <li key={player.id}>
                  <AvatarPortrait
                    avatar={avatarWithStyles(
                      player.avatarSeed,
                      resolveStyles(player.avatarStyles, player.avatarSeed),
                    )}
                    className="avatar-room__guest"
                  />
                  <span className="avatar-room__name">{player.name}</span>
                  {player.avatarSeed ? (
                    <form action={clearGuestAvatarAction}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="player" value={player.id} />
                      <button type="submit" className="btn btn--quiet">
                        Figur verwerfen
                      </button>
                    </form>
                  ) : (
                    <span className="panel__meta">ohne Figur</span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}

          <p className="panel__meta">
            Gastfiguren gelten nur für diesen Abend und werden nie gespeichert.
          </p>
        </section>
      ) : null}

      <RoomController
        code={code}
        initial={publicRoom(current, "play", Date.now(), meId)}
        meId={meId}
        isGuest={guest}
        tvPath={`/spiele/${current.game}/${code}/tv`}
        joinPath={`/spiele/${current.game}/${code}`}
      />
    </DetailPage>
  );
}
