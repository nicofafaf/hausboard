import type { Metadata } from "next";
import NullstundeTvApp from "@/components/nullstunde/NullstundeTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Nullstunde · TV · HausBoard" };

/**
 * NULLSTUNDE am TV: Der Fernseher öffnet die Lobby selbst und bekommt dafür
 * einen vierstelligen Code aus der einen Lobby. Läuft schon eine
 * Nullstunde-Lobby, wird sie weitergeführt; sonst ersetzt sie die alte Lobby.
 */
export default async function TvNullstundePage() {
  const viewer = await getTvPageViewer();
  let lobby = currentLobby(viewer.personId);
  if (!lobby || lobby.kind !== "nullstunde") {
    lobby = openLobby(viewer.personId, "nullstunde");
  }
  return <NullstundeTvApp initialLobby={lobby} />;
}
