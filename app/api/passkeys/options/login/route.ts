import { NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { prisma } from "@/lib/db";
import { webauthnSettings } from "@/lib/security/webauthn";

export async function POST(request: Request) {
  const settings = webauthnSettings(request);
  const options = await generateAuthenticationOptions({
    rpID: settings.rpID,
    allowCredentials: [],
    userVerification: "required",
    timeout: 120_000,
  });
  await prisma.webAuthnChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const challenge = await prisma.webAuthnChallenge.create({
    data: {
      challenge: options.challenge,
      kind: "login",
      expiresAt: new Date(Date.now() + 2 * 60 * 1000),
    },
  });
  return NextResponse.json({ options, challengeId: challenge.id });
}
