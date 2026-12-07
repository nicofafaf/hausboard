/**
 * Beitritts-Code für den Spielabend.
 *
 * Der Code wird nicht gespeichert, sondern aus Raumcode und einem
 * Zehn-Minuten-Fenster abgeleitet. Damit gilt er automatisch zehn Minuten,
 * wechselt danach von selbst und hinterlässt nichts, was aufgeräumt werden
 * müsste. Er ersetzt keinen Gast-Code im Haushalt: Er erlaubt nur, in genau
 * diesem Abend als Gast mitzuspielen.
 */
export const JOIN_CODE_MS = 10 * 60_000;

export function joinFenster(now: number): number {
  return Math.floor(now / JOIN_CODE_MS);
}

export function joinFensterEnde(now: number): number {
  return (joinFenster(now) + 1) * JOIN_CODE_MS;
}

/** 32-Bit-FNV über Raumcode und Fenster, sechs Ziffern mit führenden Nullen. */
export function joinCodeFor(roomCode: string, now: number): string {
  const input = `${roomCode}:${joinFenster(now)}`;
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return String((hash >>> 0) % 1_000_000).padStart(6, "0");
}

export function istJoinCode(value: string): boolean {
  return /^\d{6}$/.test(value);
}
