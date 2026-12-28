/**
 * Messing-Gravuren für die Feldarten und die Spielfigur auf dem Brett.
 * Alles im Code als SVG gezeichnet, eine Linienfarbe (#c9a227), kein Paket,
 * keine Bilddateien. Der Feldname steht immer darunter (in ActivityBrettBoard).
 */
import type { ActivityFeldTyp } from "@/lib/activity/brett";
import { activityFarbeInfo, type ActivityFarbe } from "@/lib/activity/figuren";

const BRASS = "#c9a227";

export function BrettFeldSymbol({
  typ,
  className,
}: {
  typ: ActivityFeldTyp;
  className?: string;
}) {
  const common = {
    viewBox: "0 0 64 64",
    className,
    fill: "none",
    stroke: BRASS,
    strokeWidth: 3.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: "false" as const,
  };
  switch (typ) {
    case "start":
      return (
        <svg {...common}>
          <path d="M19 54V11" />
          <path d="M19 14h28l-7 9 7 9H19" />
          <path d="M12 54h30" />
        </svg>
      );
    case "ziel":
      return (
        <svg {...common}>
          <circle cx="32" cy="32" r="22" />
          <circle cx="32" cy="32" r="13" />
          <circle cx="32" cy="32" r="4" fill={BRASS} stroke="none" />
          <path d="M32 5v8M32 51v8M5 32h8M51 32h8" />
        </svg>
      );
    case "zeichnen":
      return (
        <svg {...common}>
          <path d="M13 51l4-13L41 14l9 9-24 24-13 4z" />
          <path d="M37 18l9 9" />
          <path d="M17 38l9 9" />
          <path d="M13 51l7-3" />
        </svg>
      );
    case "pantomime":
      return (
        <svg {...common}>
          <path d="M15 17c11-6 23-6 34 0v16c0 12-8 21-17 25-9-4-17-13-17-25V17z" />
          <path d="M23 29c2-2 5-2 7 0" />
          <path d="M34 29c2-2 5-2 7 0" />
          <path d="M25 42c4 4 10 4 14 0" />
        </svg>
      );
    case "beschreiben":
      return (
        <svg {...common}>
          <path d="M16 11h32a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H31L19 54V43h-3a5 5 0 0 1-5-5V16a5 5 0 0 1 5-5z" />
          <path d="M21 23h22" />
          <path d="M21 32h15" />
        </svg>
      );
    case "doppel":
      return (
        <svg {...common}>
          <circle cx="23" cy="32" r="14" />
          <circle cx="41" cy="32" r="14" />
        </svg>
      );
    case "ereignis":
      return (
        <svg {...common}>
          <path d="M32 9l7 15 16.5 2.2-12 11.6 2.9 16.4L32 46l-14.4 8.2 2.9-16.4-12-11.6L25 24l7-15z" />
        </svg>
      );
    case "pech":
      return (
        <svg {...common}>
          <path d="M18 38a10 10 0 0 1 2-19.4A13 13 0 0 1 45 22a9.5 9.5 0 0 1-1 16H18z" />
          <path d="M23 45l-3 7M33 45l-3 7M43 45l-3 7" />
        </svg>
      );
    case "bonus":
      return (
        <svg {...common}>
          <path d="M20 13h24l10 13-22 27L10 26l10-13z" />
          <path d="M10 26h44" />
          <path d="M22 26l10-13 10 13-10 27-10-27z" />
        </svg>
      );
    default:
      return null;
  }
}

/** Kleine Spielfigur (Meeple) in der gewählten Farbe; immer mit Name daneben. */
export function BrettFigur({
  farbe,
  className,
}: {
  farbe: ActivityFarbe;
  className?: string;
}) {
  const hex = activityFarbeInfo(farbe).hex;
  return (
    <svg
      viewBox="0 0 24 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="7" r="5.2" fill={hex} stroke="#0b0d10" strokeWidth="1.4" />
      <path
        d="M3.5 29c0-7.4 3.4-12.4 8.5-12.4S20.5 21.6 20.5 29c0 .8-.6 1.4-1.4 1.4H4.9C4.1 30.4 3.5 29.8 3.5 29z"
        fill={hex}
        stroke="#0b0d10"
        strokeWidth="1.4"
      />
    </svg>
  );
}
