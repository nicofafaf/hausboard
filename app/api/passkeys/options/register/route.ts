import { NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { webauthnSettings } from "@/lib/security/webauthn";

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family") {
    return NextResponse.json({ error: "Du bist nicht angemeldet. Melde dich neu an." }, { status: 401 });
  }
  const existing = await prisma.passkey.findMany({
    where: { personId: viewer.personId },
    select: { credentialId: true },
  });
  const settings = webauthnSettings(request);
  const options = await generateRegistrationOptions({
    rpName: settings.rpName,
    rpID: settings.rpID,
    userName: viewer.name,
    userDisplayName: viewer.name,
    userID: new TextEncoder().encode(viewer.personId),
    attestationType: "none",
    excludeCredentials: existing.map((item) => ({ id: item.credentialId })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
      authenticatorAttachment: "platform",
    },
    timeout: 120_000,
  });
  await prisma.webAuthnChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const challenge = await prisma.webAuthnChallenge.create({
    data: {
      challenge: options.challenge,
      personId: viewer.personId,
      kind: "register",
      expiresAt: new Date(Date.now() + 2 * 60 * 1000),
    },
  });
  return NextResponse.json({ options, challengeId: challenge.id });
}
