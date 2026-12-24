/**
 * Runde 46: dieselben drei Figuren wie im 3D-Haus (Runde 45) als kleine
 * SVG-Figur für Brett, Spielerleiste und TV-Bühnen. Farbe und Detail kommen
 * aus `HAUS_FIGUREN`; niemand bringt eine eigene Farbe mit.
 */
import type { CSSProperties } from "react";
import { HAUS_FIGUREN } from "@/lib/haus/licht";

export type FpFigurDef = (typeof HAUS_FIGUREN)[number];

/** Person → Figur: Name zuerst, sonst stabil über die Kennung. */
export function fpFigur(name: string, seed = ""): FpFigurDef {
  const key = `${name} ${seed}`.toLowerCase();
  for (const figur of HAUS_FIGUREN) {
    if (key.includes(figur.id) || key.includes(figur.name.toLowerCase())) return figur;
  }
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return HAUS_FIGUREN[hash % HAUS_FIGUREN.length];
}

export default function FpFigur({
  name,
  seed,
  size = 28,
  className,
}: {
  name: string;
  seed?: string;
  size?: number;
  className?: string;
}) {
  const figur = fpFigur(name, seed);
  return (
    <span
      className={["fp-figur", className].filter(Boolean).join(" ")}
      data-fp-figur={figur.id}
      data-fp-figur-detail={figur.detail}
      data-fp-figur-farbe={figur.color}
      title={figur.name}
      style={{ width: size, height: size, "--fp-figur-farbe": figur.color } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 48" width={size} height={size} focusable="false">
        {/* Beine */}
        <rect x="13" y="35" width="5.5" height="10" rx="2.7" fill="#9aa3ad" />
        <rect x="21.5" y="35" width="5.5" height="10" rx="2.7" fill="#9aa3ad" />
        {/* Arme */}
        <rect x="3.5" y="24" width="6" height="15" rx="3" fill={figur.color} transform="rotate(8 6.5 24)" />
        <rect x="30.5" y="24" width="6" height="15" rx="3" fill={figur.color} transform="rotate(-8 33.5 24)" />
        {/* Oberkörper */}
        <rect x="10" y="22" width="20" height="17" rx="8" fill={figur.color} />
        {/* Hals */}
        <rect x="17.5" y="19" width="5" height="5" rx="2" fill="#f2efe9" />
        {/* Kopf */}
        <circle cx="20" cy="12.5" r="9" fill="#f2efe9" />
        {/* Haare in eigener Farbe */}
        <path d="M11 11.5a9 9 0 0 1 18 0c-3-3.2-6-4-9-4s-6 .8-9 4Z" fill={figur.color} />
        {/* Augen */}
        <circle cx="16.5" cy="13.5" r="1.1" fill="#0b0d10" />
        <circle cx="23.5" cy="13.5" r="1.1" fill="#0b0d10" />
        {figur.detail === "brille" ? (
          <g fill="none" stroke="#0b0d10" strokeWidth="1.1">
            <circle cx="16.5" cy="13.5" r="3" />
            <circle cx="23.5" cy="13.5" r="3" />
            <path d="M19.5 13.5h1" />
          </g>
        ) : null}
        {figur.detail === "haarband" ? (
          <g>
            <rect x="10.5" y="7" width="19" height="3" rx="1.5" fill="#c9a227" />
            <circle cx="29" cy="7.5" r="3.6" fill={figur.color} />
          </g>
        ) : null}
        {figur.detail === "kopfhoerer" ? (
          <g>
            <path d="M10.5 12a9.5 9.5 0 0 1 19 0" fill="none" stroke="#0b0d10" strokeWidth="2.4" />
            <rect x="8" y="10" width="4" height="7" rx="2" fill="#c9a227" />
            <rect x="28" y="10" width="4" height="7" rx="2" fill="#c9a227" />
          </g>
        ) : null}
      </svg>
    </span>
  );
}
