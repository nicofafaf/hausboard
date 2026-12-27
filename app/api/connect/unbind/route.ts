import { cookies } from "next/headers";
import { CONNECT_COOKIE } from "@/lib/connect/code";
import { disconnectBinding } from "@/lib/connect/server";
import { TV_REMOTE_COOKIE } from "@/lib/tv/remote";

export const dynamic = "force-dynamic";

/** Knopf „Trennen“: die Bindung wird sofort gelöst. */
export async function POST() {
  const store = await cookies();
  const token = store.get(CONNECT_COOKIE)?.value ?? null;
  const result = await disconnectBinding(token);
  store.delete(CONNECT_COOKIE);
  if (result.remoteId) store.delete(TV_REMOTE_COOKIE);
  return Response.json(
    { ok: true, wasBound: result.wasBound, sessionEnded: result.sessionEnded },
    { headers: { "Cache-Control": "no-store" } },
  );
}
