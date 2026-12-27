import { cookies, headers } from "next/headers";
import { getViewer } from "@/lib/auth";
import {
  CONNECT_COOKIE,
  CONNECT_COOKIE_MAX_AGE,
  CONNECT_ERROR_TEXT,
  type ConnectErrorReason,
} from "@/lib/connect/code";
import { redeemConnectCode } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

const ERROR_KEY: Record<ConnectErrorReason, keyof typeof CONNECT_ERROR_TEXT> = {
  invalid: "invalid",
  expired: "expired",
  ended: "ended",
  locked: "locked",
  unauthenticated: "unauthenticated",
};

/** Das Handy tippt den Runden-Code ein und landet direkt am richtigen Ziel. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) {
    return Response.json(
      { error: CONNECT_ERROR_TEXT.unauthenticated, reason: "unauthenticated" },
      { status: 401 },
    );
  }
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const userAgent = (await headers()).get("user-agent") ?? undefined;
  const result = await redeemConnectCode({ viewer, rawCode: code, deviceName: userAgent });

  if (!result.ok) {
    return Response.json(
      { error: CONNECT_ERROR_TEXT[ERROR_KEY[result.reason]], reason: result.reason },
      { status: result.status },
    );
  }

  const store = await cookies();
  store.set(CONNECT_COOKIE, result.bindingToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CONNECT_COOKIE_MAX_AGE,
  });

  return Response.json(
    {
      ok: true,
      href: result.href,
      title: result.title,
      kind: result.kind,
      role: result.role,
      target: result.target,
      roomCode: result.roomCode,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
