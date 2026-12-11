-- Anmeldung: Passkeys, gemerkte Geräte und Sicherheitswort für Admin-Aktionen.

ALTER TABLE "Person"
  ADD COLUMN "securityPhraseHash" TEXT,
  ADD COLUMN "securityPhraseSetAt" TIMESTAMP(3),
  ADD COLUMN "recoveryCodeHash" TEXT,
  ADD COLUMN "recoveryCodeSetAt" TIMESTAMP(3),
  ADD COLUMN "securityFails" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "securityLockedUntil" TIMESTAMP(3);

ALTER TABLE "Session"
  ADD COLUMN "deviceName" TEXT,
  ADD COLUMN "userAgent" TEXT,
  ADD COLUMN "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "remembered" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "Passkey" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "publicKey" TEXT NOT NULL,
  "counter" INTEGER NOT NULL DEFAULT 0,
  "label" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastUsedAt" TIMESTAMP(3),
  CONSTRAINT "Passkey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Passkey_credentialId_key" ON "Passkey"("credentialId");
CREATE INDEX "Passkey_personId_idx" ON "Passkey"("personId");
ALTER TABLE "Passkey"
  ADD CONSTRAINT "Passkey_personId_fkey"
  FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WebAuthnChallenge" (
  "id" TEXT NOT NULL,
  "challenge" TEXT NOT NULL,
  "personId" TEXT,
  "kind" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3),
  CONSTRAINT "WebAuthnChallenge_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WebAuthnChallenge_challenge_key" ON "WebAuthnChallenge"("challenge");
CREATE INDEX "WebAuthnChallenge_expiresAt_idx" ON "WebAuthnChallenge"("expiresAt");
CREATE INDEX "WebAuthnChallenge_personId_kind_idx" ON "WebAuthnChallenge"("personId", "kind");
