import { cookies, headers } from "next/headers";
import { createEphemeralGuestSession, getViewer } from "@/lib/auth";
import type { Viewer } from "@/lib/access";
import {
  CONNECT_COOKIE,
  CONNECT_COOKIE_MAX_AGE,
  CONNECT_ERROR_TEXT,
  CONNECT_CODE_TTL_MS,
  type ConnectErrorReason,
} from "@/lib/connect/code";
import { redeemConnectCode } from "@/lib/connect/server";

export const dynamic = "force-dynamic";

const ERROR_KEY: Record<ConnectErrorReason, keyof typeof CONNECT_ERROR_TEXT> = {
  invalid: "invalid",
  expired: "expired",
  ended: "ended",
  full: "full",
  running: "running",
  locked: "locked",
  unauthenticated: "unauthenticated",
};

function shortToken(value: unknown): string | null {
  return typeof value === "string" && value.length >= 6 && value.length <= 120 ? value : null;
}

/**
 * Das Handy tippt den Runden-Code ein und landet direkt am richtigen Ziel.
 * Ohne Anmeldung wird eine kurzlebige Gast-Sitzung angelegt: Gäste ohne
 * Familiencode kommen so direkt in die Lobby und sehen nur ihre Rolle.
 */
export async function POST(request: Request) {
  let viewer: Viewer | null = await getViewer();
  // Ein Handy mit alter TV-Sitzung ist beim Scan/Füttern des Codes ein Gast,
  // kein Fernseher: sonst würde der Code abgelehnt („Der Code passt nicht“).
  if (!viewer || (viewer.kind === "family" && viewer.role === "TV")) {
    const ttl = CONNECT_CODE_TTL_MS;
    const sessionId = await createEphemeralGuestSession(ttl);
    viewer = { kind: "guest", role: "GUEST", expiresAt: Date.now() + ttl, sessionId };
  }
  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
    name?: unknown;
    deviceId?: unknown;
    replaceToken?: unknown;
    qrGast?: unknown;
  } | null;
  const code = typeof body?.code === "string" ? body.code : "";
  const userAgent = (await headers()).get("user-agent") ?? undefined;
  const result = await redeemConnectCode({
    viewer,
    rawCode: code,
    deviceName: userAgent,
    guestName: typeof body?.name === "string" ? body.name : null,
    qrGast: body?.qrGast === true,
    deviceId: shortToken(body?.deviceId),
    replaceToken: shortToken(body?.replaceToken),
  });

  if (!result.ok) {
    return Response.json(
      { error: CONNECT_ERROR_TEXT[ERROR_KEY[result.reason]], reason: result.reason },
      { status: result.status, headers: { "Cache-Control": "no-store" } },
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
      bindingToken: result.bindingToken,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
