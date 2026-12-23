import type { CSSProperties } from "react";
import {
  BRAND_MARK_PATHS,
  BRAND_MARK_STROKES,
  BRAND_MARK_VIEWBOX,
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

/** Das handgezeichnete HausBoard-Zeichen als React-Baustein. */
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
      {...a11y}
    >
      <circle
        cx="256"
        cy="256"
        r="190"
        fill="none"
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.ring}
      />
      <path
        d={BRAND_MARK_PATHS[0]}
        fill="none"
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.roof}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={BRAND_MARK_PATHS[1]}
        fill="none"
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.house}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={BRAND_MARK_PATHS[2]}
        fill="none"
        stroke="currentColor"
        strokeWidth={BRAND_MARK_STROKES.h}
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Vollmarke: Zeichen und Wortmarke, Größe und Farbe ruhig vererbbar. */
export function BrandLockup({
  markSize = 24,
  markVariant = "brass",
  wordVariant = "inherit",
  label = "HausBoard",
  className,
}: {
  markSize?: number;
  markVariant?: BrandMarkVariant;
  wordVariant?: "inherit" | "light" | "dark" | "muted";
  label?: string;
  className?: string;
}) {
  return (
    <span className={["brand-lockup", `brand-lockup--${wordVariant}`, className].filter(Boolean).join(" ")}>
      <BrandMark size={markSize} variant={markVariant} />
      <span className="brand-lockup__word">{label}</span>
    </span>
  );
}
