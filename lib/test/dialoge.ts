/**
 * W9 P3: Testauslöser für Dialoge, die sonst nur durch Zufall, Zeit oder eine
 * laufende Partie erscheinen. Aktiv nur, wenn der Prüfserver
 * `HAUSBOARD_TEST_DIALOGE=1` setzt. Im Betrieb fehlt die Variable, dann
 * liefert `testDialogAus` immer `undefined` – ein Query-Parameter wirkt nie.
 */
export const TEST_DIALOGE_AKTIV = process.env.HAUSBOARD_TEST_DIALOGE === "1";

/** Liefert den erlaubten Dialog-Namen nur mit gesetztem Prüfflag, sonst nichts. */
export function testDialogAus<T extends string>(
  wert: string | string[] | string[][] | undefined,
  erlaubt: readonly T[],
): T | undefined {
  if (!TEST_DIALOGE_AKTIV) return undefined;
  const roh = Array.isArray(wert) ? wert[0] : wert;
  const name = Array.isArray(roh) ? roh[0] : roh;
  return typeof name === "string" && (erlaubt as readonly string[]).includes(name) ? (name as T) : undefined;
}
