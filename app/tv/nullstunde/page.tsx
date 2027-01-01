import type { Metadata } from "next";
import NullstundeTvApp from "@/components/nullstunde/NullstundeTvApp";
import { getTvPageViewer } from "@/lib/auth";
import { currentLobby, openLobby } from "@/lib/lobby/service";
import { testDialogAus } from "@/lib/test/dialoge";
import { tvSpielLobby } from "@/lib/test/tvSpiele";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata: Metadata = { title: "Nullstunde · TV · HausBoard" };

/**
 * NULLSTUNDE am TV: Der Fernseher öffnet die Lobby selbst und bekommt dafür
 * einen vierstelligen Code aus der einen Lobby. Läuft schon eine
 * Nullstunde-Lobby, wird sie weitergeführt; sonst ersetzt sie die alte Lobby.
 */
export default async function TvNullstundePage({ searchParams }: { searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }> }) {
  const viewer = await getTvPageViewer();
  // W10 P1: Nur mit Prüfflag (HAUSBOARD_TEST_DIALOGE=1) zeigt der TV echte laufende Spiele für den Sprachscan.
  const params = searchParams ? await searchParams : undefined;
  const testZustand = testDialogAus(params?.test_dialog, ["nullstunde-lauf", "nullstunde-protokoll"] as const);
  if (testZustand) {
    const lobby = tvSpielLobby(testZustand);
    return <NullstundeTvApp initialLobby={lobby} />;
  }
  let lobby = currentLobby(viewer.personId);
  if (!lobby || lobby.kind !== "nullstunde") {
    lobby = openLobby(viewer.personId, "nullstunde");
  }
  return <NullstundeTvApp initialLobby={lobby} />;
}
