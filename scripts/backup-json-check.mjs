#!/usr/bin/env node
/**
 * Echter Test für JSON-Backup: eigene eingebettete Postgres, alle Migrationen,
 * Testdaten, Export per Befehl, Daten verändern, Import per Befehl, alles
 * wieder da. Prüft auch, dass keine Geheimnisse im Export stehen und dass
 * Anmeldung, Code-Hash und Einstellungen den Import überstehen.
 *
 *   npm run backup:json:check
 */
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { PrismaClient } from "@prisma/client";

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      srv.close(() => resolve(address.port));
    });
  });
}

function run(command, args, env) {
  const res = spawnSync(command, args, {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  if (res.status !== 0) {
    throw new Error(
      `${command} ${args.join(" ")} fehlgeschlagen (${res.status}):\n${res.stdout}\n${res.stderr}`,
    );
  }
  return res;
}

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "grün" : "ROT "}  ${name}${detail ? ` · ${detail}` : ""}`);
}

const tmpDir = await mkdtemp(path.join(os.tmpdir(), "hausboard-backup-"));
const pgDir = path.join(tmpDir, "pg");
const port = await freePort();
const pg = new EmbeddedPostgres({
  databaseDir: pgDir,
  user: "postgres",
  password: "postgres",
  port,
  persistent: true,
  autoRehydrateSymlinks: true,
});

let db;
try {
  await pg.initialise();
  const fs = await import("node:fs");
  fs.appendFileSync(`${pgDir}/postgresql.conf`, `\nunix_socket_directories = '${pgDir}'\n`);
  await pg.start();
  await pg.createDatabase("backupcheck");
  const url = `postgresql://postgres:postgres@127.0.0.1:${port}/backupcheck?schema=public`;
  const env = { DATABASE_URL: url };

  run("npx", ["prisma", "migrate", "deploy"], env);
  check("Migrationen auf leerer Datenbank", true, "prisma migrate deploy Exit 0");

  process.env.DATABASE_URL = url;
  db = new PrismaClient({ datasourceUrl: url });

  await db.recipe.create({ data: { id: "r-test", name: "Testgericht" } });
  await db.person.create({
    data: {
      id: "nico",
      name: "Nico",
      role: "ADMIN",
      rotationOrder: 0,
      codeHash: "geheimer-code-hash",
    },
  });
  await db.person.create({ data: { id: "mira", name: "Mira", role: "FAMILY", rotationOrder: 1 } });
  await db.session.create({
    data: {
      tokenHash: "geheimer-session-hash",
      personId: "nico",
      role: "ADMIN",
      expiresAt: new Date("2027-01-01T00:00:00.000Z"),
    },
  });
  await db.setting.create({ data: { key: "calendar.token", value: "geheimer-kalender-token" } });
  await db.area.create({ data: { id: "kueche", name: "Küche", floor: "EG" } });
  await db.areaOwner.create({ data: { areaId: "kueche", personId: "nico" } });
  await db.task.create({
    data: {
      id: "t1",
      areaId: "kueche",
      title: "Küche wischen",
      rhythm: "weekly",
      points: 10,
    },
  });
  await db.taskOwner.create({ data: { taskId: "t1", personId: "mira" } });
  await db.taskCompletion.create({
    data: {
      id: "c1",
      taskId: "t1",
      personId: "mira",
      completedOn: "2026-12-27",
      weekKey: "2026-W52",
      occurrenceKey: "2026-W52",
      points: 10,
    },
  });
  await db.taskTemplate.create({
    data: { id: "tt1", personId: "mira", title: "Schnell", areaId: "kueche", points: 2 },
  });
  await db.specialDay.create({
    data: { id: "sd1", personId: "nico", kind: "BIRTHDAY", day: 1, month: 1, gift: "Buch" },
  });
  await db.shoppingItem.create({
    data: { id: "s1", name: "Milch", quantity: "2", category: "Kühlung", priority: true },
  });
  await db.wasteAppointment.create({
    data: { id: "wa1", kind: "rest", date: "2026-12-29" },
  });
  await db.wasteCycle.create({
    data: { kind: "papier", rhythm: "every_2_weeks", startOn: "2026-12-30" },
  });
  await db.wasteConfirmation.create({
    data: { id: "wc1", kind: "rest", date: "2026-12-29", putOutByPersonId: "nico" },
  });
  await db.wasteException.create({
    data: { id: "we1", kind: "papier", date: "2026-12-30", movedTo: "2026-12-31" },
  });
  await db.mealExpense.create({
    data: {
      id: "me1",
      amountCents: 12345,
      spentOn: "2026-12-27",
      purpose: "Wocheneinkauf",
      weekKey: "2026-W52",
      createdByPersonId: "nico",
    },
  });
  await db.talerAccount.upsert({
    where: { id: "haushalt" },
    update: { balance: 77 },
    create: { id: "haushalt", balance: 77 },
  });
  await db.talerEntry.create({
    data: { id: "te1", accountId: "haushalt", amount: 77, reason: "Start", source: "allgemein" },
  });
  await db.talerGrant.create({
    data: {
      id: "tg1",
      partyId: "p1",
      personId: "nico",
      personName: "Nico",
      weekKey: "2026-W52",
      earned: 40,
      amount: 40,
    },
  });
  await db.soloRecord.create({
    data: {
      id: "sr1",
      gameId: "reaktion",
      playerId: "nico",
      playerName: "Nico",
      value: 210,
      unit: "ms",
      better: "lower",
    },
  });
  await db.familiePartyHistory.create({
    data: {
      id: "fh1",
      partyId: "p1",
      playedAt: new Date("2026-12-26T20:00:00.000Z"),
      rounds: 12,
      winnerId: "nico",
      winnerName: "Nico",
      winnerCoins: 40,
      rows: [{ personId: "nico", name: "Nico", coins: 40 }],
    },
  });
  await db.weekPack.create({
    data: { id: "wp1", weekKey: "2026-W52", startsOn: "2026-12-21", boxId: "alltag", active: true },
  });
  await db.weekPackCard.create({
    data: { id: "wpc1", packId: "wp1", recipeId: "r-test", dayIndex: 0, drawIndex: 0 },
  });
  await db.kistenDraw.create({
    data: { id: "kd1", chestId: "alltag", recipeId: "r-test", stage: "alltag", weekKey: "2026-W52" },
  });
  await db.chronikEntry.create({
    data: {
      id: "ch1",
      drawId: "kd1",
      chestId: "alltag",
      recipeId: "r-test",
      recipeName: "Testgericht",
      personName: "Nico",
    },
  });

  const exportFile = path.join(tmpDir, "sicherung.json");
  run("npx", ["tsx", "scripts/backup-json.ts", "export", exportFile], env);
  const raw = await readFile(exportFile, "utf8");
  const file = JSON.parse(raw);
  check("Export-Befehl schreibt JSON", file.app === "HausBoard" && file.version === 2, exportFile);
  check(
    "Export enthält alle Bereiche",
    file.data.people.length === 2 &&
      file.data.tasks.length === 1 &&
      file.data.completions.length === 1 &&
      file.data.wasteAppointments.length === 1 &&
      file.data.wasteCycles.length === 1 &&
      file.data.mealExpenses.length === 1 &&
      file.data.weekPacks.length === 1 &&
      file.data.soloRecords.length === 1 &&
      file.data.familiePartyHistory.length === 1 &&
      file.data.talerEntries.length === 2,
    `Personen ${file.counts.people}, Aufgaben ${file.counts.tasks}, Müll ${file.counts.wasteAppointments}/${file.counts.wasteCycles}, Pakete ${file.counts.weekPacks}`,
  );
  check(
    "Export enthält keine Geheimnisse",
    !raw.includes("geheimer-code-hash") &&
      !raw.includes("geheimer-session-hash") &&
      !raw.includes("geheimer-kalender-token") &&
      !raw.includes("codeHash") &&
      !raw.includes("tokenHash"),
  );

  // Bestand verändern: Daten weg, Namen anders, Zusatz dazu.
  await db.person.update({ where: { id: "nico" }, data: { name: "Nico Geändert" } });
  await db.taskCompletion.deleteMany();
  await db.shoppingItem.deleteMany();
  await db.shoppingItem.create({ data: { id: "extra", name: "Extra", category: "Sonstiges" } });
  await db.wasteAppointment.deleteMany();
  await db.mealExpense.deleteMany();
  await db.weekPack.deleteMany();
  await db.soloRecord.deleteMany();
  check("Bestand vor Import verändert", (await db.taskCompletion.count()) === 0);

  run("npx", ["tsx", "scripts/backup-json.ts", "import", exportFile], env);

  const after = {
    nico: await db.person.findUnique({ where: { id: "nico" } }),
    mira: await db.person.findUnique({ where: { id: "mira" } }),
    completions: await db.taskCompletion.count(),
    shopping: await db.shoppingItem.findMany({ orderBy: { id: "asc" } }),
    appointments: await db.wasteAppointment.count(),
    cycles: await db.wasteCycle.count(),
    confirmations: await db.wasteConfirmation.count(),
    exceptions: await db.wasteException.count(),
    expenses: await db.mealExpense.count(),
    packs: await db.weekPack.count(),
    cards: await db.weekPackCard.count(),
    draws: await db.kistenDraw.count(),
    chronik: await db.chronikEntry.count(),
    solo: await db.soloRecord.count(),
    history: await db.familiePartyHistory.count(),
    talerBalance: (await db.talerAccount.findUnique({ where: { id: "haushalt" } }))?.balance,
    talerEntries: await db.talerEntry.count(),
    grants: await db.talerGrant.count(),
    templates: await db.taskTemplate.count(),
    specialDays: await db.specialDay.count(),
    session: await db.session.count(),
    setting: (await db.setting.findUnique({ where: { key: "calendar.token" } }))?.value,
    taskOwners: await db.taskOwner.count(),
    areaOwners: await db.areaOwner.count(),
  };
  check("Personen wieder da", after.nico?.name === "Nico" && after.mira?.name === "Mira");
  check(
    "Aufgaben und Abschlüsse wieder da",
    after.completions === 1 && after.taskOwners === 1 && after.areaOwners === 1 && after.templates === 1,
  );
  check(
    "Müll vollständig wieder da",
    after.appointments === 1 &&
      after.cycles === 1 &&
      after.confirmations === 1 &&
      after.exceptions === 1,
  );
  check(
    "Wochenplan, Budget und Spiele wieder da",
    after.expenses === 1 &&
      after.packs === 1 &&
      after.cards === 1 &&
      after.draws === 1 &&
      after.chronik === 1 &&
      after.solo === 1 &&
      after.history === 1 &&
      after.talerBalance === 77 &&
      after.talerEntries === 2 &&
      after.grants === 1,
  );
  check(
    "Einkauf und besondere Tage wieder da, Zusatz weg",
    after.shopping.length === 1 &&
      after.shopping[0]?.id === "s1" &&
      after.shopping[0]?.priority === true &&
      after.specialDays === 1,
  );
  check(
    "Geheimnisse und Anmeldung unangetastet",
    after.nico?.codeHash === "geheimer-code-hash" &&
      after.session === 1 &&
      after.setting === "geheimer-kalender-token",
  );
} catch (error) {
  check("Ablauf ohne Fehler", false, error instanceof Error ? error.message : String(error));
} finally {
  await db?.$disconnect().catch(() => undefined);
  await pg.stop().catch(() => undefined);
  await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
}

const failed = results.filter((entry) => !entry.ok);
console.log("");
console.log(`${results.length - failed.length}/${results.length} Prüfungen grün.`);
process.exitCode = failed.length > 0 ? 1 : 0;
