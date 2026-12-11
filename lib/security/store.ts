import { prisma } from "@/lib/db";

export async function listOwnPasskeys(personId: string) {
  return prisma.passkey.findMany({
    where: { personId },
    orderBy: { createdAt: "desc" },
    select: { id: true, label: true, createdAt: true, lastUsedAt: true },
  });
}

export async function listOwnSessions(personId: string) {
  return prisma.session.findMany({
    where: { personId, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: "desc" },
    select: {
      id: true,
      deviceName: true,
      lastUsedAt: true,
      createdAt: true,
      remembered: true,
      expiresAt: true,
    },
  });
}

export async function securityPhraseStatus(personId: string) {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      securityPhraseHash: true,
      securityPhraseSetAt: true,
      recoveryCodeHash: true,
    },
  });
  return {
    hasPhrase: Boolean(person?.securityPhraseHash),
    setAt: person?.securityPhraseSetAt ?? null,
    hasRecoveryCode: Boolean(person?.recoveryCodeHash),
  };
}
