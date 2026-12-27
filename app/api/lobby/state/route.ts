import { getTvPageViewer } from "@/lib/auth";
import { currentLobby } from "@/lib/lobby/service";
import { APP_VERSION_LABEL } from "@/lib/version";

export const dynamic = "force-dynamic";

/** Der TV liest den Stand seiner Lobby: Code, Geräte, Teams, Phase. */
export async function GET() {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json(
      { error: "Nur der Fernseher liest die Lobby." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    { lobby: currentLobby(viewer.personId), version: APP_VERSION_LABEL },
    { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } },
  );
}
