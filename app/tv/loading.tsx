"use client";

import { BrandLoader } from "@/components/brand";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/** Ruhiges TV-Ladebild mit eigener Größe: Messing auf #0b0d10, Text ≥ 28 px. */
export default function TvLoading() {
  const s = sFuer(useSprache());
  return (
    <main className="brand-loader-page brand-loader-page--tv" aria-label={s("TV-Bühne lädt")}>
      <BrandLoader variant="tv" label={s("Bild wird geladen")} />
    </main>
  );
}
