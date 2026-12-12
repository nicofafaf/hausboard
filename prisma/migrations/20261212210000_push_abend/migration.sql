-- Runde AD: VAPID-Schlüssel in der Datenbank, tote Abos zählen mit.

CREATE TABLE "PushKey" (
    "id" TEXT NOT NULL DEFAULT 'vapid',
    "publicKey" TEXT NOT NULL,
    "privateKey" TEXT NOT NULL,
    "subject" TEXT NOT NULL DEFAULT 'mailto:hausboard@local.invalid',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushKey_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "PushSubscription" ADD COLUMN "lastOkAt" TIMESTAMP(3);
ALTER TABLE "PushSubscription" ADD COLUMN "failCount" INTEGER NOT NULL DEFAULT 0;
