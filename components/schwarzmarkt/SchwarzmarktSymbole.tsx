/**
 * SCHWARZMARKT-Symbole: reine SVG-Formen in currentColor. Immer dekorativ
 * (aria-hidden), die Bedeutung trägt daneben immer Text. Kein Emoji, kein Neon.
 */
import type { CSSProperties } from "react";

interface SymbolProps {
  className?: string;
  size?: number;
  style?: CSSProperties;
}

function basis(props: SymbolProps): {
  className?: string;
  width: number;
  height: number;
  viewBox: string;
  "aria-hidden": "true";
  focusable: "false";
  style?: CSSProperties;
} {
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

/** Koffer: Messing-Koffer mit Griff und Schloss. */
export function KofferSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="10.5" width="25" height="16.5" rx="2.5" />
      <path d="M11 10.5V7.5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" />
      <path d="M3.5 18h25" />
      <rect x="13.5" y="15.5" width="5" height="5.5" rx="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Schloss: Vorhängeschloss mit Bügel und Schlüsselloch. */
export function SchlossSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="7.5" y="14" width="17" height="13" rx="2.5" />
      <path d="M11 14v-3.5a5 5 0 0 1 10 0V14" />
      <circle cx="16" cy="19.5" r="1.7" fill="currentColor" stroke="none" />
      <path d="M16 21v3" />
    </svg>
  );
}

/** Patrone: Leben; `an` füllt die Hülse mit Messing. */
export function PatroneSymbol({ an = true, ...props }: SymbolProps & { an?: boolean }) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4.5h8v3l2 3.5v14a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2v-14l2-3.5z" />
      <path d="M10 11h12" />
      {an ? <path d="M12 15h8v7h-8z" fill="currentColor" stroke="none" /> : <path d="M11.5 21.5l9-8" />}
    </svg>
  );
}

/** Gold-Chip: runde Messingmarke mit Prägung. */
export function ChipSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="16" cy="16" r="11.5" />
      <circle cx="16" cy="16" r="7" />
      <path d="M16 9.5v13M9.5 16h13" />
    </svg>
  );
}

/** Umschlag: Schwarzer Umschlag mit Messingsiegel. */
export function UmschlagSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="8" width="24" height="17" rx="2.5" />
      <path d="M4.5 10l11.5 8 11.5-8" />
      <circle cx="16" cy="18.5" r="2.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Waage: Seitenwette und Abwägung. */
export function WaageSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4.5v23M9 27.5h14M6 9.5h20M16 9.5L7 11M16 9.5l9 1.5" />
      <path d="M3.5 19a4 4 0 0 0 7 0L7 11zM21.5 19a4 4 0 0 0 7 0L25 11z" />
    </svg>
  );
}

/** Hammer: Auktions-Zuschlag. */
export function HammerSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 25l11-11" />
      <path d="M14.5 5.5l8 8-3.5 3.5-8-8z" />
      <path d="M21 10l5-3.5V12l-3 2" />
      <path d="M4.5 27.5h11" />
    </svg>
  );
}

/** Tribunal: Wett-Jury der Ausgeschiedenen. */
export function TribunalSymbol(props: SymbolProps) {
  return (
    <svg {...basis(props)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 4l10 4v7c0 6.2-4 10.4-10 12.8C10 25.4 6 21.2 6 15V8z" />
      <path d="M11.5 14.5l3 3 6-6" />
    </svg>
  );
}
