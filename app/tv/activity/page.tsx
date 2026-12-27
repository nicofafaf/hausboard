import type { Metadata } from "next";
import ActivityTvApp from "@/components/activity/ActivityTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby } from "@/lib/lobby/service";
import { APP_VERSION_LABEL } from "@/lib/version";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Activity · TV · HausBoard" };

/**
 * Activity am TV: Hauptmenü mit „Neue Partie“, offene Lobby mit Code und QR
 * und die laufende Partie – alles an einem Ort. Eine schon offene
 * Activity-Lobby wird beim Neuladen direkt wieder gezeigt.
 */
export default async function TvActivityPage() {
  const viewer = await getTvPageViewer();
  const lobby = currentLobby(viewer.personId);
  const initialLobby = lobby && lobby.kind === "activity" ? lobby : null;
  return <ActivityTvApp initialLobby={initialLobby} initialVersion={APP_VERSION_LABEL} />;
}
