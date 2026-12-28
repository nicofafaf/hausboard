/**
 * Ortsfotos für „Wo liegt was?“: AVIF-Varianten in 480, 960 und 1200 px.
 * Die JPG-Datei bleibt als Rückfall; die AVIF-Dateien erzeugt
 * scripts/bild-avif.mjs.
 */
export function placeAvifSet(jpg: string): string | undefined {
  if (!jpg.startsWith("/images/wo-liegt-was/places/") || !jpg.endsWith(".jpg")) return undefined;
  const base = jpg.slice(0, -4);
  return `${base}-480.avif 480w, ${base}-960.avif 960w, ${base}-1200.avif 1200w`;
}
