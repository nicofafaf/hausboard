/**
 * W9 P1: Sprache auf dem Server lesen und einen gebundenen Übersetzer für
 * Tiefseiten liefern. Liest denselben Cookie wie alle anderen Seiten.
 */
import { cookies } from "next/headers";
import { leseSprache, SPRACHE_COOKIE } from "./sprache";
import { sFuer } from "./ui";
import type { Sprache } from "./texte";

export async function holeSprache(): Promise<Sprache> {
  const store = await cookies();
  return leseSprache(store.get(SPRACHE_COOKIE)?.value);
}

export type SeitenTexte = (deutsch: string, werte?: Record<string, string | number>) => string;

/** Sprache und Übersetzer in einem Schritt für Server-Komponenten. */
export async function serverS(): Promise<{ sprache: Sprache; s: SeitenTexte }> {
  const sprache = await holeSprache();
  return { sprache, s: sFuer(sprache) };
}
