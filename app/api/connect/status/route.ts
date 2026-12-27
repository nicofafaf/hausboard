import { getTvPageViewer } from "@/lib/auth";
import { tvSessionStatus } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

/** Der TV fragt nach: gilt sein Runden-Code noch und wie viele Handys hängen dran? */
export async function GET(request: Request) {
  const viewer = await getTvPageViewer();
  if (!viewer || viewer.role !== "TV") {
    return Response.json({ error: "Nur der Fernseher." }, { status: 403 });
  }
  const sessionId = new URL(request.url).searchParams.get("sessionId") ?? "";
  const status = tvSessionStatus(sessionId, viewer.personId);
  return Response.json(status, { headers: { "Cache-Control": "no-store" } });
}
