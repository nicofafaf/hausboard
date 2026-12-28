import { getTvPageViewer } from "@/lib/auth";
import { applyKopfgeldAction, getKopfgeldRoom } from "@/lib/kopfgeld/runtime";
import { istTvAktionErlaubt, parseKopfgeldAktion } from "@/lib/kopfgeld/server";

export const dynamic = "force-dynamic";

/** TV-Aktion: Einstellungen, Start, Nochmal. Der TV darf nie für ein Handy spielen. */
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ ok: false, error: "Nur der Fernseher steuert diese Runde." }, { status: 403 });
  }
  const room = getKopfgeldRoom(code);
  if (!room) {
    return Response.json({ ok: false, error: "Die Runde gibt es nicht mehr." }, { status: 404 });
  }
  if (room.tvId !== viewer.personId) {
    return Response.json({ ok: false, error: "Diese Runde gehört zu einem anderen Fernseher." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const aktion = parseKopfgeldAktion(body);
  if (!aktion || !istTvAktionErlaubt(aktion)) {
    return Response.json({ ok: false, error: "Diese Aktion kennt der TV nicht." }, { status: 400 });
  }
  const result = applyKopfgeldAction(code, { art: "tv", tvId: viewer.personId }, aktion);
  if (result.code === 404 || !result.sicht) {
    return Response.json(
      { ok: false, error: result.fehler ?? "Die Runde gibt es nicht mehr." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(
    { ok: result.ok, error: result.fehler, state: result.sicht },
    { status: result.ok ? 200 : 409, headers: { "Cache-Control": "no-store" } },
  );
}
