import { getTvPageViewer } from "@/lib/auth";
import { isTvCounts, isTvStage, readTvStage, setTvStage } from "@/lib/tv/buehne";
import {
  countPairedRemotes,
  hasActivePairCode,
  readTvRemoteView,
} from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/**
 * Der TV liest den Stand alle 40 ms – Bühne und Fernbedienungs-Zustand in
 * einer Antwort (Auswahl im Dock, Lautstärke, Pause, Bildschirm, Aufgabe,
 * wer zuletzt gesteuert hat).
 */
export async function GET() {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  const [state, remote, pairCodeActive, pairedCount] = await Promise.all([
    readTvStage(),
    readTvRemoteView(),
    // Nur der TV selbst erfährt, ob sein angezeigter Code noch gilt. Nach
    // jedem Koppeln holt er sich sofort einen neuen.
    viewer.role === "TV" ? hasActivePairCode(viewer.personId) : Promise.resolve(true),
    viewer.role === "TV" ? countPairedRemotes() : Promise.resolve(0),
  ]);
  return Response.json(
    { ...state, remote, pairCodeActive, paired: pairedCount > 0 },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Das Handy setzt den Zustand. Gäste und der TV selbst dürfen das nicht. */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  if (viewer.kind !== "family" || viewer.role === "GUEST" || viewer.role === "TV") {
    return Response.json({ error: "Das ist nur für die Familie. Melde dich als Familienmitglied an." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as {
    stage?: unknown;
    counts?: unknown;
  } | null;
  if (!body || !isTvStage(body.stage)) {
    return Response.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }
  // Die Zählung ist freiwillig; wenn sie kommt, muss sie stimmen.
  if (body.counts !== undefined && !isTvCounts(body.counts)) {
    return Response.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400 });
  }
  const state = await setTvStage(
    body.stage,
    viewer.personId,
    body.counts === undefined ? null : body.counts,
  );
  return Response.json({ ok: true, ...state }, { headers: { "Cache-Control": "no-store" } });
}
