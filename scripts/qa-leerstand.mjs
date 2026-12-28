/**
 * QA-Leerstand für Runde 26: legt eine kleine, isolierte Testdatenbank
 * (`hausboard_leer`) auf dem lokalen PostgreSQL an, in der die echten
 * Leerzustände von /heute, /muell, /meine, /kalender und /woche erreichbar sind.
 *
 * - Kein Prod-Eingriff: läuft nur gegen 127.0.0.1/localhost und schreibt nur
 *   in die Datenbank `hausboard_leer`; die normale QA-/Prod-Datenbank bleibt
 *   unberührt.
 * - Legt eine Admin-Sitzung (Nico) und eine Freund-Sitzung (Freund, ohne
 *   Haushaltsrechte) an und schreibt die Storage-States nach
 *   tmp/qa-leer-admin.json und tmp/qa-leer-freund.json.
 * - SESSION_SECRET muss dasselbe sein wie beim Server, der auf die Datenbank
 *   zeigt (Standard: lokales QA-Secret).
 *
 * Aufruf:
 *   DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5531/hausboard?schema=public' \
 *   SESSION_SECRET='…' node scripts/qa-leerstand.mjs
 */
import { createHash, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const DB_NAME = "hausboard_leer";
const sourceUrl = process.env.DATABASE_URL;
if (!sourceUrl) {
  console.error("DATABASE_URL fehlt.");
  process.exit(2);
}
const parsed = new URL(sourceUrl);
if (!["127.0.0.1", "localhost"].includes(parsed.hostname)) {
  console.error(`Abbruch: Nur lokale QA-Datenbanken erlaubt (host=${parsed.hostname}).`);
  process.exit(2);
}
const secret = process.env.SESSION_SECRET?.trim() || "local-welle-f-test-secret-0123456789abcdef";

const adminUrl = new URL(sourceUrl);
adminUrl.pathname = "/postgres";
const emptyUrl = new URL(sourceUrl);
emptyUrl.pathname = `/${DB_NAME}`;

function client(url) {
  return new PrismaClient({ datasources: { db: { url: url.toString() } } });
}

function hashToken(token) {
  return createHash("sha256").update(`${secret}:${token}`).digest("hex");
}

const admin = client(adminUrl);
try {
  const exists = await admin.$queryRawUnsafe(
    "SELECT 1 AS ok FROM pg_database WHERE datname = $1",
    DB_NAME,
  );
  if (!Array.isArray(exists) || exists.length === 0) {
    // Name ist fest und geprüft; CREATE DATABASE braucht Bezeichner ohne Bind.
    await admin.$executeRawUnsafe(`CREATE DATABASE "${DB_NAME}"`);
    console.log(`Datenbank ${DB_NAME} angelegt.`);
  } else {
    console.log(`Datenbank ${DB_NAME} vorhanden.`);
  }
} finally {
  await admin.$disconnect();
}

execFileSync("npx", ["prisma", "db", "push", "--skip-generate"], {
  env: { ...process.env, DATABASE_URL: emptyUrl.toString() },
  stdio: "inherit",
});

const db = client(emptyUrl);
try {
  // Leerer Bestand für Aufgaben, Müll, Wochenpack, Kalender-Partytermine.
  await db.task.deleteMany();
  await db.taskTemplate.deleteMany();
  await db.taskCompletion.deleteMany();
  await db.area.deleteMany();
  await db.wasteAppointment.deleteMany();
  await db.wasteCycle.deleteMany();
  await db.wasteException.deleteMany();
  await db.wasteConfirmation.deleteMany();
  await db.weekPack.deleteMany();
  await db.mealCard.deleteMany();
  await db.mealIngredient.deleteMany();
  await db.cookDuel.deleteMany();
  await db.recipeCollection.deleteMany();
  await db.recipe.deleteMany();
  await db.ingredient.deleteMany();
  await db.pushSubscription.deleteMany();
  await db.specialDay.deleteMany();
  await db.houseNotice.deleteMany();
  await db.session.deleteMany();

  // Ein Bewohner reicht für die leeren Ansichten.
  await db.person.deleteMany();
  await db.person.createMany({
    data: [
      { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
      { id: "freund", name: "Freund", role: "FRIEND", rotationOrder: 1, active: true },
    ],
  });

  // Frischer Müll-Abgleich: /muell zeigt den Leerzustand statt extern zu laden.
  const now = new Date().toISOString();
  for (const [key, value] of [
    ["waste.sourceSyncedAt", now],
    ["waste.sourceError", ""],
    ["waste.sourceAttemptAt", ""],
    ["waste.sourceAddress", "Musterstraße 1, Neckarsulm"],
    ["family_party_events", "[]"],
  ]) {
    await db.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  await db.setting.deleteMany({ where: { key: "calendar.token" } }).catch(() => undefined);

  const adminToken = randomBytes(32).toString("base64url");
  const friendToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db.session.createMany({
    data: [
      {
        tokenHash: hashToken(adminToken),
        personId: "nico",
        role: "ADMIN",
        expiresAt: expires,
        remembered: true,
      },
      {
        tokenHash: hashToken(friendToken),
        personId: "freund",
        role: "FRIEND",
        expiresAt: expires,
      },
    ],
  });

  fs.mkdirSync("tmp", { recursive: true });
  const state = (token) => ({
    cookies: [
      {
        name: "hausboard_session",
        value: token,
        domain: "127.0.0.1",
        path: "/",
        expires: Math.floor(expires.getTime() / 1000),
        httpOnly: true,
        secure: false,
        sameSite: "Lax",
      },
    ],
    origins: [],
  });
  fs.writeFileSync("tmp/qa-leer-admin.json", JSON.stringify(state(adminToken), null, 2));
  fs.writeFileSync("tmp/qa-leer-freund.json", JSON.stringify(state(friendToken), null, 2));

  const [tasks, waste, sessions] = await Promise.all([
    db.task.count(),
    db.wasteAppointment.count(),
    db.session.count(),
  ]);
  console.log(
    `QA-Leerstand bereit: ${DB_NAME}, ${tasks} Aufgaben, ${waste} Müllpläne, ${sessions} Sitzungen.`,
  );
  console.log(`Starten: DATABASE_URL='${emptyUrl.toString()}' PORT=3013 node .next/standalone/server.js`);
} finally {
  await db.$disconnect();
}
