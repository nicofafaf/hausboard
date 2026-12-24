import { NextResponse } from "next/server";
import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { createFamilySession } from "@/lib/auth";
import { isGuestExpired, normalizeRole } from "@/lib/access";
import { prisma } from "@/lib/db";
import { deviceNameFromAgent } from "@/lib/security/device";
import { publicKeyBytes, webauthnSettings } from "@/lib/security/webauthn";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { challengeId?: string; response?: { id?: string }; remember?: boolean }
    | null;
  if (!body?.challengeId || !body.response?.id) {
    return NextResponse.json({ error: "Face ID hat keine Antwort geliefert. Versuche es erneut." }, { status: 400 });
  }
  const challenge = await prisma.webAuthnChallenge.findFirst({
    where: { id: body.challengeId, kind: "login", usedAt: null, expiresAt: { gt: new Date() } },
  });
  if (!challenge) {
    return NextResponse.json({ error: "Die Anfrage ist abgelaufen. Starte sie neu." }, { status: 400 });
  }
  const used = await prisma.webAuthnChallenge.updateMany({
    where: { id: challenge.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) {
    return NextResponse.json({ error: "Die Anfrage wurde schon benutzt. Starte sie neu." }, { status: 400 });
  }

  const passkey = await prisma.passkey.findUnique({
    where: { credentialId: body.response.id },
    include: { person: true },
  });
  if (
    !passkey ||
    !passkey.person.active ||
    isGuestExpired(passkey.person.role, passkey.person.expiresAt)
  ) {
    return NextResponse.json({ error: "Face ID ist nicht bekannt. Richte sie neu ein." }, { status: 401 });
  }

  const settings = webauthnSettings(request);
  try {
    const verification = await verifyAuthenticationResponse({
      response: body.response as Parameters<typeof verifyAuthenticationResponse>[0]["response"],
      expectedChallenge: challenge.challenge,
      expectedOrigin: settings.origins,
      expectedRPID: settings.rpID,
      credential: {
        id: passkey.credentialId,
        publicKey: publicKeyBytes(passkey.publicKey),
        counter: passkey.counter,
      },
      requireUserVerification: true,
    });
    if (!verification.verified) {
      return NextResponse.json({ error: "Face ID passt nicht. Nutze den PIN." }, { status: 401 });
    }
    await prisma.passkey.update({
      where: { id: passkey.id },
      data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() },
    });
    await createFamilySession(passkey.personId, normalizeRole(passkey.person.role), {
      remember: body.remember !== false,
      deviceName: deviceNameFromAgent(request.headers.get("user-agent")),
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Face ID passt nicht. Nutze den PIN." }, { status: 401 });
  }
}
