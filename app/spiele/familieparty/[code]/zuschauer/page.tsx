import { notFound } from "next/navigation";
import FamiliePartySpectator from "@/components/familieparty/FamiliePartySpectator";
import { getViewer } from "@/lib/auth";
import { joinFamiliePartySpectatorAction } from "@/lib/gameActions";
import { publicRoom } from "@/lib/games/engine";
import { getRoom } from "@/lib/games/runtime";
import { creditPartyTaler } from "@/lib/familieparty/taler";
import { PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

export const dynamic = "force-dynamic";

export const metadata = { title: "FamilieParty · Zuschauen" };

export default async function FamiliePartySpectatorPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const room = getRoom(code);
  if (!room || room.game !== "familieparty") notFound();
  await creditPartyTaler(room);

  const viewer = await getViewer();
  const playerId = viewer
    ? viewer.kind === "family"
      ? `p:${viewer.personId}`
      : `g:${viewer.sessionId}`
    : null;
  const spectatorId = viewer
    ? viewer.kind === "family"
      ? `s:${viewer.personId}`
      : `s:${viewer.sessionId}`
    : null;
  const spectator = spectatorId
    ? (room.spectators ?? []).find((entry) => entry.id === spectatorId)
    : null;

  if (playerId && room.players.some((player) => player.id === playerId)) {
    return (
      <main className="page">
        <section className="hero">
          <p className="eyebrow">FamilieParty</p>
          <h1 className="hero__title">Du spielst mit</h1>
          <p className="hero__meta">Diese Ansicht ist für Zuschauer ohne eigenen Platz am Brett.</p>
          <PrimaerKnopf href={`/spiele/familieparty/${room.code}`}>
            Zur Spielansicht
          </PrimaerKnopf>
        </section>
      </main>
    );
  }

  if (!spectator) {
    return (
      <main className="page">
        <section className="hero">
          <p className="eyebrow">FamilieParty · Zuschauen</p>
          <h1 className="hero__title">Nur zusehen und wetten</h1>
          <p className="hero__meta">
            Kein Konto, keine Figur, kein Würfeln. Du siehst die Bühne und kannst im
            Fünf-Sekunden-Fenster auf eine Person wetten.
          </p>
        </section>
        <form action={joinFamiliePartySpectatorAction} className="joinform">
          <input type="hidden" name="code" value={room.code} />
          <label>
            <span>Name am TV</span>
            <input name="name" maxLength={20} defaultValue="Zuschauer" aria-label="Name am TV" />
          </label>
          <PrimaerKnopf type="submit">
            Als Zuschauer beitreten
          </PrimaerKnopf>
        </form>
        <p>
          <SekundaerKnopf href={`/spiele/familieparty/${room.code}/tv`}>
            Nur die TV-Bühne öffnen
          </SekundaerKnopf>
        </p>
      </main>
    );
  }

  return (
    <FamiliePartySpectator
      code={room.code}
      spectatorId={spectator.id}
      initial={publicRoom(room, "play", Date.now(), spectator.id)}
    />
  );
}
