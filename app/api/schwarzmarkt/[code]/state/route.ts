import { getViewer } from "@/lib/auth";
import { getSchwarzmarktSicht } from "@/lib/schwarzmarkt/runtime";
import { schwarzmarktPlayerIdForViewer } from "@/lib/schwarzmarkt/server";
import { settleSchwarzmarktRoom } from "@/lib/spiele/settle";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0, must-revalidate" };

/** Schnappschuss: `?view=tv` ohne Geheimnisse, `?view=play` nur mit eigener Sicht. */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const cleanCode = String(code).replace(/\D/g, "").slice(0, 4);
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = schwarzmarktPlayerIdForViewer(viewer);
    if (!meId) {
      return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401, headers: NO_STORE });
    }
  }

  const sicht = getSchwarzmarktSicht(cleanCode, meId);
  if (!sicht) {
    return Response.json(
      { error: "Die Runde fehlt. Der TV zeigt einen neuen Code." },
      { status: 404, headers: NO_STORE },
    );
  }
  if (audience === "play" && sicht.art !== "hand") {
    return Response.json(
      { error: "Dieses Gerät spielt nicht in dieser Runde mit." },
      { status: 403, headers: NO_STORE },
    );
  }
  // Beendete Partie einmalig in die Spiel-Chronik übernehmen.
  await settleSchwarzmarktRoom(cleanCode);
  return Response.json(sicht, { headers: NO_STORE });
}
