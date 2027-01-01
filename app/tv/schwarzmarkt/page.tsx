import type { Metadata } from "next";
import SchwarzmarktTvApp from "@/components/schwarzmarkt/SchwarzmarktTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";
import { testDialogAus } from "@/lib/test/dialoge";
import { tvSpielLobby } from "@/lib/test/tvSpiele";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Schwarzmarkt · TV · HausBoard" };

/**
 * SCHWARZMARKT am TV: Der Fernseher öffnet die Lobby selbst und bekommt dafür
 * einen vierstelligen Code aus der einen Lobby. Läuft schon eine
 * Schwarzmarkt-Lobby, wird sie weitergeführt; sonst ersetzt sie die alte Lobby.
 */
export default async function TvSchwarzmarktPage({ searchParams }: { searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }> }) {
  const viewer = await getTvPageViewer();
  // W10 P1: Nur mit Prüfflag (HAUSBOARD_TEST_DIALOGE=1) zeigt der TV echte laufende Spiele für den Sprachscan.
  const params = searchParams ? await searchParams : undefined;
  const testZustand = testDialogAus(params?.test_dialog, ["schwarzmarkt-lauf", "schwarzmarkt-wertung"] as const);
  if (testZustand) {
    const lobby = tvSpielLobby(testZustand);
    return <SchwarzmarktTvApp initialLobby={lobby} />;
  }
  let lobby = currentLobby(viewer.personId);
  if (!lobby || lobby.kind !== "schwarzmarkt") {
    lobby = openLobby(viewer.personId, "schwarzmarkt");
  }
  return <SchwarzmarktTvApp initialLobby={lobby} />;
}
