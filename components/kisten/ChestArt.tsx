import type { ChestId } from "@/lib/kisten/staffel";

export type ChestState = "zu" | "bereit" | "oeffnend" | "offen";

/**
 * Jede Kiste als eigene SVG-Zeichnung, nur aus den vier Palettenfarben:
 * Korpus, Deckel, Griff, zwei Scharniere und Beschlag sind eigene Formen.
 * Bei „oeffnend“/„offen“ klappt der Deckel in 520 ms ease-out auf, Licht
 * fällt aus dem Inneren, die Karte steigt auf und setzt sich.
 */
export default function ChestArt({
  chestId,
  open = false,
  state,
  className,
}: {
  chestId: ChestId;
  open?: boolean;
  state?: ChestState;
  className?: string;
}) {
  const resolved: ChestState = state ?? (open ? "offen" : "zu");
  const opened = resolved === "oeffnend" || resolved === "offen";
  const accent =
    chestId === "mythic"
      ? "#9aa3ad"
      : chestId === "nachttisch" || chestId === "alltag"
        ? "#9aa3ad"
        : "#c9a227";
  const trim = chestId === "gold" || chestId === "regenbogen" || chestId === "festtag" ? "#f2efe9" : "#c9a227";
  const bodyFill = "#0b0d10";
  const isWide = chestId === "festtag" || chestId === "gold" || chestId === "regenbogen";
  const bodyX = isWide ? 44 : 50;
  const bodyW = isWide ? 232 : 220;

  return (
    <svg
      className={`chestart chestart--${chestId}${opened ? " is-open" : ""} is-${resolved}${className ? ` ${className}` : ""}`}
      viewBox="0 0 320 260"
      role="img"
      aria-label={`Kiste: ${chestId}`}
      data-chest={chestId}
      data-state={resolved}
    >
      <ellipse cx="160" cy="222" rx="124" ry="20" fill="#0b0d10" opacity="0.65" />

      {/* Licht aus dem Inneren: nur Linien und Flächen der Palette, kein Verlauf. */}
      <g className="chestart__light" aria-hidden>
        <path d="M 132 120 L 188 120 L 234 26 L 86 26 Z" fill="#f2efe9" opacity="0.12" />
        <path d="M 148 120 L 172 120 L 202 40 L 118 40 Z" fill="#c9a227" opacity="0.18" />
        <ellipse cx="160" cy="124" rx="92" ry="20" fill="#f2efe9" opacity="0.16" />
      </g>

      {/* Die Karte im Inneren: steigt auf und setzt sich. */}
      <g className="chestart__card" aria-hidden>
        <rect x="128" y="64" width="64" height="86" rx="6" fill="#f2efe9" stroke={accent} strokeWidth="2" />
        <rect x="135" y="72" width="50" height="38" rx="3" fill="#0b0d10" opacity="0.9" />
        <path d="M 137 120 H 183 M 137 128 H 170" stroke="#0b0d10" strokeWidth="2" strokeLinecap="round" />
        <circle cx="160" cy="52" r="5" fill={accent} />
      </g>

      {/* Korpus und Öffnung. */}
      <g className="chestart__body">
        <rect x={bodyX + 10} y="110" width={bodyW - 20} height="28" rx="8" fill="#0b0d10" stroke={accent} strokeWidth="1.5" opacity="0.9" />
        <rect x={bodyX} y="134" width={bodyW} height="86" rx="12" fill={bodyFill} stroke={accent} strokeWidth="2.5" />
        <path d={`M ${bodyX + 14} 150 H ${bodyX + bodyW - 14}`} stroke={trim} strokeWidth="1.4" opacity="0.55" />
          <path d={`M ${bodyX + 16} 206 H ${bodyX + bodyW - 16}`} stroke="#0b0d10" strokeWidth="2" opacity="0.6" />
      </g>

      {/* Beschlag: Ecken und Bänder als eigene Formen. */}
      <g className="chestart__beschlag">
        <rect x={bodyX - 2} y="138" width="16" height="16" rx="3" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.2" />
        <rect x={bodyX + bodyW - 14} y="138" width="16" height="16" rx="3" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.2" />
        <rect x={bodyX - 2} y="200" width="16" height="16" rx="3" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.2" />
        <rect x={bodyX + bodyW - 14} y="200" width="16" height="16" rx="3" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.2" />
        {(chestId === "festtag" || chestId === "gold" || chestId === "regenbogen" || chestId === "mythic") ? (
          <rect x={bodyX + bodyW / 2 - 24} y="148" width="48" height="40" rx="6" fill="#0b0d10" stroke={trim} strokeWidth="2" />
        ) : (
          <circle cx="160" cy="170" r="9" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.5" />
        )}
        {chestId === "mythic" ? (
          <>
            <path d="M 150 162 H 170 V 176 H 150 Z" fill="#9aa3ad" opacity="0.35" />
            <path d="M 153 162 V 158 A 7 7 0 0 1 167 158 V 162" fill="none" stroke="#f2efe9" strokeWidth="2" />
          </>
        ) : (
          <path d={`M ${bodyX + bodyW / 2 - 14} 162 H ${bodyX + bodyW / 2 + 14} M ${bodyX + bodyW / 2 - 14} 170 H ${bodyX + bodyW / 2 + 14} M ${bodyX + bodyW / 2 - 14} 178 H ${bodyX + bodyW / 2 + 8}`} stroke={trim} strokeWidth="1.6" strokeLinecap="round" />
        )}
        {chestId === "regenbogen" ? (
          <path d={`M ${bodyX + 8} 146 V 212 M ${bodyX + bodyW - 8} 146 V 212`} stroke="#f2efe9" strokeWidth="1.6" opacity="0.5" strokeDasharray="4 4" />
        ) : null}
      </g>

      {/* Scharniere: zwei getrennte Beschläge zwischen Korpus und Deckel. */}
      <g className="chestart__hinge">
        <rect x="76" y="130" width="26" height="12" rx="4" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.5" />
        <rect x="218" y="130" width="26" height="12" rx="4" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.5" />
        <circle cx="82" cy="136" r="2" fill="#0b0d10" />
        <circle cx="238" cy="136" r="2" fill="#0b0d10" />
      </g>

      {/* Deckel mit eigenem Griff. */}
      <g className="chestart__lid">
        <rect x={isWide ? 34 : 42} y="94" width={isWide ? 252 : 236} height="42" rx="12" fill="#0b0d10" stroke={accent} strokeWidth="2.5" />
        <path d={`M ${isWide ? 50 : 58} 108 H ${isWide ? 270 : 262}`} stroke={trim} strokeWidth="1.6" opacity="0.6" />
        <path d={`M ${isWide ? 50 : 58} 124 H ${isWide ? 270 : 262}`} stroke={trim} strokeWidth="1.2" opacity="0.28" />
        {chestId === "gold" || chestId === "festtag" ? (
          <path d="M 160 96 L 176 114 L 160 132 L 144 114 Z" fill={accent} stroke="#f2efe9" strokeWidth="1.2" />
        ) : null}
        <g className="chestart__grip">
          {chestId === "gold" || chestId === "regenbogen" ? (
            <path d="M 130 94 Q 160 70 190 94" fill="none" stroke={trim} strokeWidth="7" strokeLinecap="round" />
          ) : chestId === "mythic" ? (
            <path d="M 140 94 L 148 78 L 160 88 L 172 78 L 180 94" fill="none" stroke="#9aa3ad" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          ) : chestId === "nachttisch" || chestId === "alltag" ? (
            <rect x="134" y="86" width="52" height="14" rx="7" fill="#c9a227" stroke="#0b0d10" strokeWidth="1.5" />
          ) : (
            <path d="M 132 96 Q 160 78 188 96" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" />
          )}
        </g>
      </g>
    </svg>
  );
}
