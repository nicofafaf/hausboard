import type { Metadata } from "next";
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
  const sicht = lobby.schwarzmarkt;
  return (
    <main style={{ padding: 40, color: "#f2efe9", background: "#0b0d10", minHeight: "100vh" }}>
      <p>HAUSBOARD · SCHWARZMARKT</p>
      <h1 style={{ fontSize: 64 }}>SCHWARZMARKT</h1>
      <p style={{ fontSize: 40 }} data-sm-code>
        {lobby.code}
      </p>
      <p style={{ fontSize: 28 }}>Status: {sicht?.status ?? "LOBBY"}</p>
    </main>
  );
}
