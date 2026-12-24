import { NextResponse } from "next/server";
import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deviceNameFromAgent } from "@/lib/security/device";
import { webauthnSettings } from "@/lib/security/webauthn";

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return NextResponse.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as
    | { challengeId?: string; response?: unknown; label?: string }
    | null;
  if (!body?.challengeId || !body.response) {
    return NextResponse.json({ error: "Face ID hat keine Antwort geliefert. Versuche es erneut." }, { status: 400 });
  }
  const challenge = await prisma.webAuthnChallenge.findFirst({
    where: {
      id: body.challengeId,
      personId: viewer.personId,
      kind: "register",
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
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

  const settings = webauthnSettings(request);
  try {
    const verification = await verifyRegistrationResponse({
      response: body.response as Parameters<typeof verifyRegistrationResponse>[0]["response"],
      expectedChallenge: challenge.challenge,
      expectedOrigin: settings.origins,
      expectedRPID: settings.rpID,
      requireUserVerification: true,
    });
    if (!verification.verified) {
      return NextResponse.json({ error: "Face ID konnte nicht geprüft werden. Versuche es erneut." }, { status: 400 });
    }
    const credential = verification.registrationInfo.credential;
    const label =
      body.label?.trim().slice(0, 40) || deviceNameFromAgent(request.headers.get("user-agent"));
    await prisma.passkey.create({
      data: {
        personId: viewer.personId,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString("base64url"),
        counter: credential.counter,
        label,
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    // Kein Fehlertext mit Challenge oder Schlüsselmaterial nach außen geben.
    return NextResponse.json({ error: "Face ID konnte nicht geprüft werden. Versuche es erneut." }, { status: 400 });
  }
}
