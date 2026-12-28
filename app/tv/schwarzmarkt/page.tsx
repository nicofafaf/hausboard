import type { Metadata } from "next";
import SchwarzmarktTvApp from "@/components/schwarzmarkt/SchwarzmarktTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Schwarzmarkt · TV · HausBoard" };

/**
 * SCHWARZMARKT am TV: Der Fernseher öffnet die Lobby selbst und bekommt dafür
 * einen vierstelligen Code aus der einen Lobby. Läuft schon eine
 * Schwarzmarkt-Lobby, wird sie weitergeführt; sonst ersetzt sie die alte Lobby.
 */
export default async function TvSchwarzmarktPage() {
  const viewer = await getTvPageViewer();
  let lobby = currentLobby(viewer.personId);
  if (!lobby || lobby.kind !== "schwarzmarkt") {
    lobby = openLobby(viewer.personId, "schwarzmarkt");
  }
  return <SchwarzmarktTvApp initialLobby={lobby} />;
}
