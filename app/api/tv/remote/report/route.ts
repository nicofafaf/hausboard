import { getTvPageViewer } from "@/lib/auth";
import { parseTvScreenReport } from "@/lib/tv/remote";
import { reportTvScreen } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

/** Der TV meldet, was er gerade zeigt (Bereich, Titel, Hinweis, Ton, Pause). */
export async function POST(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer) return Response.json({ error: "Nicht angemeldet" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { report?: unknown } | null;
  const report = parseTvScreenReport(body?.report);
  if (!report) return Response.json({ error: "Unbekannter Bildschirmstand" }, { status: 400 });
  await reportTvScreen(report, viewer.role === "TV" ? viewer.personId : null);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
