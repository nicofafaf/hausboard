import { getViewer } from "@/lib/auth";
import { getKopfgeldSicht } from "@/lib/kopfgeld/runtime";
import { kopfgeldPlayerIdForViewer } from "@/lib/kopfgeld/server";
import { settleKopfgeldRoom } from "@/lib/spiele/settle";

export const dynamic = "force-dynamic";

/**
 * JSON-Fallback und Lebenszeichen für KOPFGELD. `view=tv` liefert nur die
 * Bühnensicht. `view=play` liefert die Hand des angemeldeten Geräts – niemals
 * die eines anderen Spielers.
 */
export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const audience = new URL(request.url).searchParams.get("view") === "tv" ? "tv" : "play";

  let meId: string | null = null;
  if (audience === "play") {
    const viewer = await getViewer();
    meId = kopfgeldPlayerIdForViewer(viewer);
    if (!meId) {
      return Response.json({ error: "Du bist nicht angemeldet." }, { status: 401 });
    }
  }

  const sicht = getKopfgeldSicht(code, meId);
  if (!sicht) {
    return Response.json({ error: "Die Runde fehlt. Der TV zeigt einen neuen Code." }, { status: 404 });
  }
  if (audience === "play" && sicht.art !== "hand") {
    return Response.json(
      { error: "Dieses Gerät spielt nicht in dieser Runde mit.", code: 403 },
      { status: 403 },
    );
  }
  // Beendete Partie einmalig in die Spiel-Chronik übernehmen.
  await settleKopfgeldRoom(code);
  return Response.json(sicht, { headers: { "Cache-Control": "no-store" } });
}
