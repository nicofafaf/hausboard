import { BrandLoader } from "@/components/brand";

/** Ruhiges TV-Ladebild mit eigener Größe: Messing auf #0b0d10, Text ≥ 28 px. */
export default function TvLoading() {
  return (
    <main className="brand-loader-page brand-loader-page--tv" aria-label="TV-Bühne lädt">
      <BrandLoader variant="tv" label="Bild wird geladen …" />
    </main>
  );
}
