import { cookies } from "next/headers";
import { TV_COOKIE } from "@/lib/tv/deviceToken";
import { tvOnline } from "@/lib/tv/presence";
import { readTvOnline, touchTvSession } from "@/lib/tv/presenceStore";

export const dynamic = "force-dynamic";

/**
 * Lebenszeichen eines gekoppelten Fernsehers. Das TV-Gerät ruft diesen
 * Endpunkt alle 20 Sekunden auf; der Zeitpunkt landet in `lastUsedAt` seiner
 * TV-Sitzung. Ohne TV-Cookie gibt es nichts zu verbuchen.
 */
export async function POST() {
  const store = await cookies();
  const token = store.get(TV_COOKIE)?.value;
  if (!token) {
    return Response.json({ ok: false, online: false }, { status: 401 });
  }
  const now = Date.now();
  const touched = await touchTvSession(token, now);
  const online = touched ? tvOnline(now, now) : await readTvOnline(now);
  return Response.json({ ok: touched, online }, { headers: { "Cache-Control": "no-store" } });
}
