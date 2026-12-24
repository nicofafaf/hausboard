import type { CSSProperties } from "react";
import {
  BRAND_MARK_PATHS,
  BRAND_MARK_STROKE,
  BRAND_MARK_VIEWBOX,
  WORDMARK_PATHS,
  WORDMARK_STROKE,
  WORDMARK_VIEWBOX,
  type BrandColorName,
} from "@/lib/brand/marke";

export type BrandMarkVariant = BrandColorName;

const VARIANT_COLOR: Record<BrandMarkVariant, string> = {
  bg: "#0b0d10",
  brass: "#c9a227",
  light: "#f2efe9",
  dark: "#0b0d10",
  muted: "#9aa3ad",
  current: "currentColor",
};

/** Bildmarke: Haus + Board im 24er-Raster, Strich 1,75, runde Enden. */
export function BrandMark({
  size = 24,
  variant = "brass",
  title,
  className,
  style,
}: {
  size?: number;
  variant?: BrandMarkVariant;
  title?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const color = VARIANT_COLOR[variant] ?? VARIANT_COLOR.brass;
  const a11y = title
    ? { role: "img" as const, "aria-label": title }
    : { "aria-hidden": true as const };
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={BRAND_MARK_VIEWBOX}
      width={size}
      height={size}
      fill="none"
      className={["brand-mark", className].filter(Boolean).join(" ")}
      style={{ color, ...style }}
      data-brand-mark="true"
      {...a11y}
    >
      {BRAND_MARK_PATHS.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={BRAND_MARK_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/** Wortmarke "HausBoard" als reine SVG-Pfade, kein Text-Element. */
export function BrandWordmark({
  height = 18,
  variant = "current",
  className,
  style,
}: {
  height?: number;
  variant?: BrandMarkVariant;
  className?: string;
  style?: CSSProperties;
}) {
  const color = VARIANT_COLOR[variant] ?? "currentColor";
  const width = (height * 152) / 32;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={WORDMARK_VIEWBOX}
      width={width}
      height={height}
      fill="none"
      className={["brand-wordmark", className].filter(Boolean).join(" ")}
      style={{ color, ...style }}
      aria-hidden="true"
      data-brand-wordmark="true"
    >
      {WORDMARK_PATHS.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={WORDMARK_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

/** Vollmarke: Bildmarke + Wortmarke mit festem Abstand, Farbe über CSS vererbbar. */
export function BrandLockup({
  markSize = 24,
  markVariant = "brass",
  wordVariant = "inherit",
  wordHeight,
  label = "HausBoard",
  className,
}: {
  markSize?: number;
  markVariant?: BrandMarkVariant;
  wordVariant?: "inherit" | "light" | "dark" | "muted";
  wordHeight?: number;
  label?: string;
  className?: string;
}) {
  const height = wordHeight ?? Math.max(12, Math.round(markSize * 0.75));
  return (
    <span
      className={["brand-lockup", `brand-lockup--${wordVariant}`, className].filter(Boolean).join(" ")}
      role="img"
      aria-label={label}
      data-brand-lockup="true"
    >
      <BrandMark size={markSize} variant={markVariant} />
      <span className={`brand-lockup__wordmark brand-wordmark--${wordVariant}`}>
        <BrandWordmark height={height} />
      </span>
    </span>
  );
}

/** Fassung für die TV-Ecke: dezent, klein, nur Marke und Pfad-Wortmarke. */
export function BrandCorner({ className }: { className?: string }) {
  return (
    <span className={["brand-corner", className].filter(Boolean).join(" ")} role="img" aria-label="HausBoard">
      <BrandMark size={34} variant="brass" />
      <BrandWordmark height={24} variant="light" />
    </span>
  );
}
