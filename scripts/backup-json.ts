/**
 * JSON-Sicherung des Haushalts per Befehl.
 *
 *   npm run backup:json -- export [datei.json]
 *   npm run backup:json -- import datei.json
 *
 * Export enthält alle Haushaltsdaten (Aufgaben, Wochenplan, Müll, Budget,
 * Mitglieder, Spiele-Stände, Einkauf) und keine Anmeldegeheimnisse. Import
 * ersetzt die Haushaltsdaten in einer Transaktion; Anmeldung, Passkeys,
 * Push-Abos und TV-Kopplungen bleiben erhalten.
 */
import { readFile, writeFile } from "node:fs/promises";
import { prisma } from "../lib/db";
import { buildBackup } from "../lib/backup";
import { loadBackupData } from "../lib/backup/export";
import { parseBackupText, restoreBackupData } from "../lib/backup/import";

const heute = new Date().toISOString().slice(0, 10);

async function main(): Promise<number> {
  const [befehl, ziel] = process.argv.slice(2);
  if (befehl === "export") {
    const file = buildBackup(await loadBackupData());
    const out = ziel ?? `hausboard-sicherung-${heute}.json`;
    await writeFile(out, `${JSON.stringify(file, null, 2)}\n`, "utf8");
    console.log(`Sicherung geschrieben: ${out}`);
    console.log(
      `Personen ${file.counts.people}, Aufgaben ${file.counts.tasks} (${file.counts.archivedTasks} archiviert), ` +
        `Abschlüsse ${file.counts.completions}, Mülltermine ${file.counts.wasteAppointments}, ` +
        `Wochenpakete ${file.counts.weekPacks}, Ausgaben ${file.counts.mealExpenses}, ` +
        `Spielstände ${file.counts.soloRecords + file.counts.familiePartyHistory + file.counts.talerGrants}.`,
    );
    return 0;
  }
  if (befehl === "import") {
    if (!ziel) {
      console.error("Pfad fehlt. Aufruf: npm run backup:json -- import <datei.json>");
      return 2;
    }
    const text = await readFile(ziel, "utf8").catch(() => {
      throw new Error(`Datei nicht lesbar: ${ziel}`);
    });
    const parsed = parseBackupText(text);
    const { counts } = await restoreBackupData(parsed);
    console.log(`Sicherung eingelesen: ${ziel}`);
    console.log(
      `Personen ${counts.people}, Aufgaben ${counts.tasks} (${counts.archivedTasks} archiviert), ` +
        `Abschlüsse ${counts.completions}, Mülltermine ${counts.wasteAppointments}, ` +
        `Wochenpakete ${counts.weekPacks}, Ausgaben ${counts.mealExpenses}, ` +
        `Spielstände ${counts.soloRecords + counts.familiePartyHistory + counts.talerGrants}.`,
    );
    return 0;
  }
  console.log(
    [
      "",
      "HausBoard · JSON-Sicherung",
      "",
      "  npm run backup:json -- export [datei.json]   alle Haushaltsdaten exportieren",
      "  npm run backup:json -- import datei.json     Sicherung wieder einlesen",
      "",
    ].join("\n"),
  );
  return befehl ? 2 : 0;
}

main()
  .then(async (code) => {
    await prisma.$disconnect();
    process.exitCode = code;
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : String(error));
    await prisma.$disconnect();
    process.exitCode = 1;
  });
