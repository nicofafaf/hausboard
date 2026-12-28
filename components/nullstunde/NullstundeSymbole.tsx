/**
 * NULLSTUNDE-Symbole: reine SVG-Formen in currentColor. Immer dekorativ
 * (aria-hidden), die Bedeutung trägt daneben immer Text. Kein Emoji, kein Neon.
 */
import type { CSSProperties } from "react";

interface SymbolProps {
  className?: string;
  size?: number;
  style?: CSSProperties;
}

function basis(props: SymbolProps): { className?: string; width: number; height: number; viewBox: string; "aria-hidden": "true"; focusable: "false"; style?: CSSProperties } {
  const size = props.size ?? 28;
  return {
    ...(props.className ? { className: props.className } : {}),
    width: size,
    height: size,
    viewBox: "0 0 32 32",
    "aria-hidden": "true",
    focusable: "false",
    ...(props.style ? { style: props.style } : {}),
  };
}

/** Zylinder: Zahlenschloss-Scheibe mit Kerbe. */
export function ZylinderSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="16" r="11.5" />
      <circle cx="16" cy="16" r="3.2" />
      <path d="M16 4.5v4.2M16 23.3v4.2M4.5 16h4.2M23.3 16h4.2" />
    </svg>
  );
}

/** Sicherung: Patrone; `an` füllt den Kern mit Messing. */
export function SicherungSymbol({ an = true, ...props }: SymbolProps & { an?: boolean }) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="10" y="7" width="12" height="18" rx="2.5" />
      <path d="M12.5 4h7M12.5 28h7" />
      <rect x="13.5" y="11" width="5" height="10" rx="1" fill={an ? "currentColor" : "none"} stroke="none" />
      {an ? null : <path d="M11 21l10-10" />}
    </svg>
  );
}

/** Lockdown: Achteck mit Riegel. */
export function LockdownSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 3.5h10L27.5 10v12L21 28.5H11L4.5 22V10z" />
      <path d="M16 10.5v11M11.5 16h9" />
    </svg>
  );
}

/** Eingabe-Schloss: Tastenfeld. */
export function EingabeSchlossSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="4" width="22" height="24" rx="3.5" />
      <g fill="currentColor" stroke="none">
        <circle cx="11.5" cy="11" r="1.6" />
        <circle cx="16" cy="11" r="1.6" />
        <circle cx="20.5" cy="11" r="1.6" />
        <circle cx="11.5" cy="16.5" r="1.6" />
        <circle cx="16" cy="16.5" r="1.6" />
        <circle cx="20.5" cy="16.5" r="1.6" />
        <circle cx="11.5" cy="22" r="1.6" />
        <circle cx="16" cy="22" r="1.6" />
        <circle cx="20.5" cy="22" r="1.6" />
      </g>
    </svg>
  );
}

/** Abzeichen: Rolle im Dossier. */
export function AbzeichenSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 3.5l10.5 4v8c0 6.4-4.3 10.6-10.5 13-6.2-2.4-10.5-6.6-10.5-13v-8z" />
      <path d="M11.5 15.8l3.2 3.2 6-6.4" />
    </svg>
  );
}

/** Riss: Saboteur, falsche Ziffer, Alarm. */
export function RissSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18.5 3L12 12.5l6 3.5-7 6.5 4 6.5" />
      <path d="M22 8.5l4-2.5M9.5 25.5L5 28M23 21l4 2.5" />
    </svg>
  );
}
