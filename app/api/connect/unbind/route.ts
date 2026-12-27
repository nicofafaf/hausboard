import { cookies } from "next/headers";
import { CONNECT_COOKIE, CONNECT_TOKEN_HEADER } from "@/lib/connect/code";
import { disconnectBinding } from "@/lib/connect/server";
import { TV_REMOTE_COOKIE } from "@/lib/tv/remote";

export const dynamic = "force-dynamic";

/** Knopf „Trennen“: die Bindung wird sofort gelöst – nur die dieses Handys. */
export async function POST(request: Request) {
  const store = await cookies();
  const cookieToken = store.get(CONNECT_COOKIE)?.value ?? null;
  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const headerToken = request.headers.get(CONNECT_TOKEN_HEADER);
  const bodyToken = typeof body?.token === "string" ? body.token : null;
  const token = headerToken || bodyToken || cookieToken;
  const result = await disconnectBinding(token);
  if (cookieToken && cookieToken === token) store.delete(CONNECT_COOKIE);
  if (result.remoteId) store.delete(TV_REMOTE_COOKIE);
  return Response.json(
    { ok: true, wasBound: result.wasBound, sessionEnded: result.sessionEnded },
    { headers: { "Cache-Control": "no-store" } },
  );
}
