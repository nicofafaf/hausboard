/** Startet den Push-Zeitplan nur im Node-Server, nicht im Edge-Runtime. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { assertServerEnv } = await import("./lib/db/env");
  try {
    assertServerEnv();
  } catch (error) {
    // Lieber klar abbrechen als mit halber Konfiguration weiterlaufen; Docker
    // zeigt den Fehler dann im Log und startet den Container neu.
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
  // VAPID-Schlüssel kommen nur aus der Umgebung; fehlen sie, bleibt Push still.
  const { getVapidConfig } = await import("./lib/push/config");
  const vapid = await getVapidConfig();
  if (!vapid) {
    console.info("Push ist nicht eingerichtet (VAPID_PUBLIC_KEY und VAPID_PRIVATE_KEY fehlen).");
  }

  const { startPushScheduler } = await import("./lib/push/scheduler");
  startPushScheduler();

  const { startBackupScheduler } = await import("./lib/backup/scheduler");
  startBackupScheduler();

  // Partie-Rekorde gehen denselben Weg wie die Einzelspiel-Rekorde.
  const { setFamilyPartyRecordSink } = await import("./lib/familieparty/records");
  const { persistPartyRecords } = await import("./lib/familieparty/recordStore");
  setFamilyPartyRecordSink((input) => {
    void persistPartyRecords(input).catch((error) => {
      console.error("Partie-Rekord nicht gespeichert", error);
    });
  });
}
