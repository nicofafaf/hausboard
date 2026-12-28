import type { Metadata } from "next";
import KopfgeldTvApp from "@/components/kopfgeld/KopfgeldTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Kopfgeld · TV · HausBoard" };

/**
 * KOPFGELD am TV: Der Fernseher öffnet die Lobby selbst und bekommt dafür
 * einen vierstelligen Code aus der einen Lobby. Läuft schon eine Kopfgeld-
 * Lobby, wird sie weitergeführt; sonst ersetzt sie die alte Lobby.
 */
export default async function TvKopfgeldPage() {
  const viewer = await getTvPageViewer();
  let lobby = currentLobby(viewer.personId);
  if (!lobby || lobby.kind !== "kopfgeld") {
    lobby = openLobby(viewer.personId, "kopfgeld");
  }
  return <KopfgeldTvApp initialLobby={lobby} />;
}
