import { notFound } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { SoloMinigame } from "@/components/familieparty/SoloMinigame";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { familyMinigameTitle } from "@/lib/familieparty/minigames/framework";
import { isSoloGameId } from "@/lib/familieparty/solo";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

/** Ein Minispiel ohne Partie: startet sofort, endet mit Ergebnis und Rekord. */
export default async function SoloGamePage({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game } = await params;
  if (!isSoloGameId(game)) notFound();
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  const playerId = viewer.kind === "family" ? `p:${viewer.personId}` : `g:${viewer.sessionId}`;
  const title = familyMinigameTitle(game);

  return (
    <DetailPage
      title={title}
      context={<p className="stage__day">Einzelspiel</p>}
      nav={AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/bereich/spiele/einzelspiel", label: "Einzelspiel" }}
    >
      <SoloMinigame
        gameId={game}
        title={title}
        playerId={playerId}
        playerName={viewer.kind === "family" ? viewer.name : "Gast"}
        backHref="/bereich/spiele/einzelspiel"
      />
    </DetailPage>
  );
}
