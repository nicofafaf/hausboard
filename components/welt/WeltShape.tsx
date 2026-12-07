import type { CSSProperties } from "react";
import type { WeltShapeId } from "@/lib/spielewelt/engine";

/**
 * Form als SVG. Form und Wort tragen die Information, Farbe ist nur Zugabe –
 * deshalb ist jede Form auch ohne Farbe unterscheidbar.
 */
export default function WeltShape({
  shape,
  size = 48,
  className,
  style,
}: {
  shape: WeltShapeId;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 48 48",
    "aria-hidden": true,
    style,
  } as const;
  if (shape === "kreis") {
    return (
      <svg {...common} className={className}>
        <circle cx="24" cy="24" r="17" fill="currentColor" />
      </svg>
    );
  }
  if (shape === "raute") {
    return (
      <svg {...common} className={className}>
        <rect x="11" y="11" width="26" height="26" transform="rotate(45 24 24)" fill="currentColor" />
      </svg>
    );
  }
  if (shape === "dreieck") {
    return (
      <svg {...common} className={className}>
        <path d="M24 7 L43 40 L5 40 Z" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg {...common} className={className}>
      <path
        d="M24 4 L29.6 18.2 L44.8 18.9 L33 28.4 L36.9 43 L24 34.7 L11.1 43 L15 28.4 L3.2 18.9 L18.4 18.2 Z"
        fill="currentColor"
      />
    </svg>
  );
}
