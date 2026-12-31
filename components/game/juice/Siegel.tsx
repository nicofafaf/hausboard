import type { SiegelArt } from "@/lib/game/figuren";

/**
 * Die sechs Siegel des Salons: Rad, Flamme, Waage, Mond, Schlüssel, Feder.
 * Eigene Linienzeichen, einfarbig über `currentColor`, 24–96 px lesbar.
 * Keine Fremdquelle, keine Emojis.
 */
export default function Siegel({
  art,
  groesse = 28,
  className,
}: {
  art: SiegelArt;
  groesse?: number;
  className?: string;
}) {
  return (
    <svg
      className={className ? `jsiegel ${className}` : "jsiegel"}
      data-siegel={art}
      width={groesse}
      height={groesse}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {art === "rad" ? (
        <>
          <circle cx="24" cy="24" r="16" />
          <circle cx="24" cy="24" r="3.4" fill="currentColor" stroke="none" />
          <path d="M24 8v12M24 28v12M8 24h12M28 24h12M12.7 12.7l8.5 8.5M26.8 26.8l8.5 8.5M35.3 12.7l-8.5 8.5M21.2 26.8l-8.5 8.5" />
        </>
      ) : null}
      {art === "flamme" ? (
        <>
          <path d="M24 6c7 8 11 14 11 21a11 11 0 0 1-22 0c0-5 2-9 5-13 1 4 3 6 5 7 0-5 0-10 1-15Z" />
          <path d="M24 26c2 3 4 5 4 8a4 4 0 0 1-8 0c0-3 2-5 4-8Z" />
        </>
      ) : null}
      {art === "waage" ? (
        <>
          <path d="M24 8v32M12 40h24M24 14l-12 6M24 14l12 6" />
          <path d="M6 26a6 6 0 0 0 12 0L12 20 6 26ZM30 26a6 6 0 0 0 12 0l-6-6-6 6Z" />
        </>
      ) : null}
      {art === "mond" ? (
        <>
          <path d="M32 8a16 16 0 1 0 8 27A13 13 0 0 1 32 8Z" />
          <path d="M38 12v6M35 15h6" />
        </>
      ) : null}
      {art === "schluessel" ? (
        <>
          <circle cx="15" cy="24" r="8" />
          <path d="M23 24h19M35 24v7M41 24v5M12 24h6" />
          <circle cx="15" cy="24" r="2" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {art === "feder" ? (
        <>
          <path d="M10 40 32 10c3 6 2 13-3 18-4 4-9 5-13 5l-6 7Z" />
          <path d="M10 40 26 22M16 34h8M20 29h7" />
        </>
      ) : null}
    </svg>
  );
}
