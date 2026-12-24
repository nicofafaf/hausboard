import { BrandMark, BrandWordmark } from "./BrandMark";

/**
 * Ruhiges Ladebild: Messingzeichen und Pfad-Wortmarke auf #0b0d10,
 * viel Luft, kein Spinner. Eigene Größen für Handy und TV.
 */
export function BrandLoader({
  variant = "phone",
  label,
}: {
  variant?: "phone" | "tv";
  label?: string;
}) {
  const tv = variant === "tv";
  return (
    <div
      className={`brand-loader brand-loader--${variant}`}
      role="status"
      aria-live="polite"
      aria-label={tv ? "TV-Bühne lädt" : "Seite lädt"}
      data-brand-loader={variant}
    >
      <BrandMark size={tv ? 184 : 104} variant="brass" className="brand-loader__mark" />
      <span className="brand-loader__wordmark" aria-hidden="true">
        <BrandWordmark height={tv ? 56 : 32} variant="light" />
      </span>
      <span className="brand-loader__line" aria-hidden="true" />
      <span className="brand-loader__label">{label ?? (tv ? "Bild wird geladen" : "Wird geladen")}</span>
    </div>
  );
}
