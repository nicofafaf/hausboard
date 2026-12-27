import { cookies } from "next/headers";
import { getViewer } from "@/lib/auth";
import { CONNECT_COOKIE } from "@/lib/connect/code";
import { resolveBinding } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

/** Was hängt dieses Handy gerade an? Endet die Runde, ist die Bindung gelöst. */
export async function GET() {
  const store = await cookies();
  const token = store.get(CONNECT_COOKIE)?.value ?? null;
  if (!token) {
    return Response.json(
      { bound: false, ended: false },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const viewer = await getViewer();
  const state = await resolveBinding(token, viewer);
  if (state.state === "bound") {
    return Response.json(
      {
        bound: true,
        ended: false,
        sessionId: state.session.id,
        kind: state.kind,
        title: state.title,
        target: state.target,
        href: state.href,
        role: state.role,
        roomCode: state.roomCode,
        boundCount: state.boundCount,
        expiresAt: state.session.expiresAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  store.delete(CONNECT_COOKIE);
  return Response.json(
    { bound: false, ended: state.state === "ended", reason: state.state === "ended" ? state.reason : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
