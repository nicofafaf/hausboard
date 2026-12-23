import { BrandLoader } from "@/components/brand";

/** Ruhiges Marken-Ladebild: Messing auf #0b0d10, viel Luft, kein Spinner. */
export default function Loading() {
  return (
    <main className="brand-loader-page" aria-label="Seite lädt">
      <BrandLoader variant="phone" />
    </main>
  );
}
