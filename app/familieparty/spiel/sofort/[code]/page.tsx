import Welcome from "@/components/ui/Welcome";
import { SekundaerKnopf } from "@/components/ui/hb";
import SofortPad from "@/components/familieparty/sofort/SofortPad";
import { getViewer } from "@/lib/auth";
import { getSofort, joinSofort, publicSofort } from "@/lib/familieparty/sofort";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sofortspiel · HausBoard" };

export default async function SofortPadPage({ params }: { params: Promise<{ code: string }> }) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const { code } = await params;
  const room = getSofort(code.replace(/\D/g, "").slice(0, 6));
  if (!room) {
    return (
      <main style={{ padding: 24 }}>
        <h1>Sofortspiel beendet</h1>
        <p>Dieser Durchgang ist vorbei. Am TV startet ein neues Spiel.</p>
        <SekundaerKnopf href="/familieparty">Zur FamilieParty</SekundaerKnopf>
      </main>
    );
  }

  const player =
    viewer.kind === "family"
      ? { id: `p:${viewer.personId}`, name: viewer.name, guest: false }
      : { id: `g:${viewer.sessionId}`, name: "Gast", guest: true };
  try {
    joinSofort(room.code, player);
  } catch (error) {
    return (
      <main style={{ padding: 24 }}>
        <h1>Beitritt nicht möglich</h1>
        <p>{error instanceof Error ? error.message : "Der Durchgang läuft schon."}</p>
        <SekundaerKnopf href="/familieparty">Zur FamilieParty</SekundaerKnopf>
      </main>
    );
  }

  return (
    <SofortPad
      code={room.code}
      initial={publicSofort(room, "play", player.id)}
      playerId={player.id}
      playerName={player.name}
    />
  );
}
