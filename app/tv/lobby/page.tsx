import type { Metadata } from "next";
import LobbyTv from "@/components/lobby/LobbyTv";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, isLobbyKind, type LobbyKind } from "@/lib/lobby/service";
import { ANONYMOUS_TV_ID } from "@/lib/tv/deviceToken";
import { APP_VERSION_LABEL } from "@/lib/version";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Lobby · TV · HausBoard" };

/**
 * Die eine Lobby am Fernseher. Öffnet der TV eine Lobby, gilt ihr Code für
 * alles darunter: Activity, Spiel, Bühne, Fernbedienung, Erinnerung, Zug.
 */
export default async function TvLobbyPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const viewer = await getTvPageViewer();
  const params = await searchParams;
  const lobby = currentLobby(viewer.personId);
  const requestedKind: LobbyKind | null = isLobbyKind(params.kind) ? params.kind : null;
  // Ein normaler Browser ohne TV-Gerät öffnet wie ein Fernseher im Wohnzimmer
  // direkt eine Activity-Lobby mit Code und QR. Ein gekoppelter TV wählt wie
  // bisher zuerst das Ziel.
  const autoKind: LobbyKind | null =
    requestedKind ?? (lobby === null && viewer.personId === ANONYMOUS_TV_ID ? "activity" : null);

  return (
    <LobbyTv
      initialLobby={lobby}
      initialVersion={APP_VERSION_LABEL}
      autoKind={autoKind}
    />
  );
}
