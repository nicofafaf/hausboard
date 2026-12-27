import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import LobbyTv from "@/components/lobby/LobbyTv";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, isLobbyKind, type LobbyKind } from "@/lib/lobby/service";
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
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const params = await searchParams;
  const autoKind: LobbyKind | null = isLobbyKind(params.kind) ? params.kind : null;

  return (
    <LobbyTv
      initialLobby={currentLobby(viewer.personId)}
      initialVersion={APP_VERSION_LABEL}
      autoKind={autoKind}
    />
  );
}
