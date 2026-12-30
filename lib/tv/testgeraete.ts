/**
 * Testkopplungen erkennen und aufräumen.
 *
 * Prüfläufe (z. B. scripts/live-push-check.mjs) koppeln echte Handys auf der
 * Live-Seite. Damit diese Kopplungen sicher als Test erkennbar sind, schickt
 * das Test-Handy eine eigene Browser-Kennung, die beim Koppeln als deviceName
 * gespeichert wird: „HausBoard-Test-Handy/1.0 (live-push-check)“. Ältere
 * Läufe vor dieser Kennung sind am „HeadlessChrome“ ihrer Kennung erkennbar –
 * ein echtes Handy sendet das nie. Entfernt werden nur Geräte mit einem
 * dieser beiden Merkmale, niemals echte Handys.
 */
import { prisma } from "../db";
import { publishBuehne } from "../events";

/** Kennung, mit der sich ein Test-Handy zu erkennen gibt (User-Agent). */
export const TEST_HANDY_KENNUNG = "HausBoard-Test-Handy/1.0";
/** Anfang der Gerätekennung, die ein Testlauf hinterlässt. */
export const TEST_GERAET_PRAEFIX = "HausBoard-Test-";
/** Merkmal älterer Prüfläufe (Playwright/Chromium ohne Bildschirm). */
export const TEST_GERAET_ALT_MERKMAL = "HeadlessChrome";

export function istTestGeraet(deviceName: string | null | undefined): boolean {
  if (typeof deviceName !== "string" || deviceName.length === 0) return false;
  return deviceName.startsWith(TEST_GERAET_PRAEFIX) || deviceName.includes(TEST_GERAET_ALT_MERKMAL);
}

export interface GeraeteZeile {
  deviceName: string | null;
  expiresAt: Date | number;
}

export interface TestgeraeteStand {
  /** Noch gültige Kopplungen insgesamt (echte und Test). */
  gesamt: number;
  /** Noch gültige Testkopplungen. */
  test: number;
  /** Kennungen der noch gültigen Testkopplungen (nur zur Anzeige). */
  testNamen: string[];
}

export function zaehleGeraete(zeilen: GeraeteZeile[], now: number = Date.now()): TestgeraeteStand {
  let gesamt = 0;
  const testNamen: string[] = [];
  let test = 0;
  for (const zeile of zeilen) {
    const ablauf = zeile.expiresAt instanceof Date ? zeile.expiresAt.getTime() : zeile.expiresAt;
    if (!(ablauf > now)) continue;
    gesamt += 1;
    if (istTestGeraet(zeile.deviceName)) {
      test += 1;
      testNamen.push(String(zeile.deviceName));
    }
  }
  return { gesamt, test, testNamen };
}

/** Stand der Kopplungen und Testkopplungen (nur was Admin sehen darf). */
export async function leseTestgeraete(now: number = Date.now()): Promise<TestgeraeteStand> {
  const zeilen = await prisma.tvRemote.findMany({ select: { deviceName: true, expiresAt: true } });
  return zaehleGeraete(zeilen, now);
}

/** Entfernt alle Testkopplungen (auch abgelaufene). Echte Geräte bleiben unberührt. */
export async function raeumeTestgeraeteAuf(now: number = Date.now()): Promise<{
  vorher: TestgeraeteStand;
  entfernt: number;
  nachher: TestgeraeteStand;
}> {
  const vorher = await leseTestgeraete(now);
  const geloescht = await prisma.tvRemote.deleteMany({
    where: {
      OR: [
        { deviceName: { startsWith: TEST_GERAET_PRAEFIX } },
        { deviceName: { contains: TEST_GERAET_ALT_MERKMAL } },
      ],
    },
  });
  if (geloescht.count > 0) publishBuehne();
  const nachher = await leseTestgeraete(now);
  return { vorher, entfernt: geloescht.count, nachher };
}
