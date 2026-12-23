"use client";

import { useId } from "react";
import type { PackTier } from "@/lib/packs/tiers";

/**
 * Die Folie: ein Bauteil für Handy und TV.
 *
 * Alles ist SVG und CSS im Repo: Crimp-Siegel, Emblem je Tier, Guilloche,
 * Doppelrand, Sicherheitsmuster, Seriennummer und sieben Marken. Kein Bild,
 * keine fremde Datei. Die Schriftgrößen stehen in Nutzeinheiten des
 * viewBox 300 × 400; 28 Einheiten sind am Handy (220 px) 20,5 px und
 * am TV (340 px) 31,7 px.
 */

export type FoilPhase = "zu" | "riss" | "offen" | "karten";

const TIER_WORD: Record<PackTier, string> = {
  bronze: "Bronze",
  silber: "Silber",
  gold: "Gold",
  prisma: "Prisma",
};

/** Zackenlinie für den Riss: y ist der Stand von 0 bis 1. */
function tearPath(progress: number): string {
  const base = 40 + Math.max(0, Math.min(1, progress)) * 332;
  const points: string[] = [`M 0 ${base.toFixed(2)}`];
  for (let index = 1; index <= 30; index += 1) {
    const x = index * 10;
    const offset = index % 2 === 0 ? 2.4 : -2.4;
    points.push(`L ${x} ${(base + offset).toFixed(2)}`);
  }
  return points.join(" ");
}

/** Crimp-Kante mit echter Zackung und einer Kerbe in der Mitte als Griff. */
function crimpPath(): string {
  const teeth: string[] = ["M 0 6"];
  for (let x = 0; x < 300; x += 7.5) {
    if (x >= 135 && x < 165) continue;
    teeth.push(`L ${x + 3.75} 0`, `L ${x + 7.5} 6`);
  }
  teeth.push("L 135 6", "Q 150 16 165 6", "L 300 6", "L 300 34", "L 0 34", "Z");
  return teeth.join(" ");
}

/** Nur die Zackenkante, ohne Kerbe: für die gravierte Kontur. */
function crimpEdge(): string {
  const teeth: string[] = ["M 0 6"];
  for (let x = 0; x < 300; x += 7.5) {
    teeth.push(`L ${x + 3.75} 0`, `L ${x + 7.5} 6`);
  }
  return teeth.join(" ");
}

/** Untere Siegelkante: ruhig, mit Zacken nach unten. */
function bottomCrimp(): string {
  const teeth: string[] = ["M 0 378", "L 300 378", "L 300 394"];
  for (let x = 300; x > 0; x -= 7.5) {
    teeth.push(`L ${x - 3.75} 400`, `L ${x - 7.5} 394`);
  }
  teeth.push("Z");
  return teeth.join(" ");
}

/** Guilloche-Ring: zwei Kreise und ein Kranz kleiner Bögen. */
function GuillocheRing({ radius }: { radius: number }) {
  const arcs = Array.from({ length: 32 }, (_, index) => index * (360 / 32));
  return (
    <g fill="none" stroke="currentColor">
      <circle r={radius} strokeWidth="1.4" opacity="0.95" />
      <circle r={radius - 5} strokeWidth="0.7" opacity="0.75" />
      <circle r={radius - 11} strokeWidth="0.6" opacity="0.55" strokeDasharray="1.6 2.8" />
      {arcs.map((angle) => (
        <path
          key={angle}
          d={`M 0 ${-radius + 2} a 6.4 6.4 0 0 1 11.2 0`}
          strokeWidth="0.7"
          opacity="0.6"
          transform={`rotate(${angle})`}
        />
      ))}
    </g>
  );
}

/** Bronze: gekreuzte Schneebesen und Gabel. */
function EmblemBronze() {
  return (
    <g>
      <g transform="rotate(-24)">
        <rect x="-5" y="-8" width="10" height="46" rx="5" fill="currentColor" />
        <rect x="-11" y="-36" width="22" height="10" rx="3.5" fill="currentColor" />
        {[-9.5, -3.2, 3.2, 9.5].map((x) => (
          <rect key={x} x={x} y="-50" width="3.8" height="18" rx="1.9" fill="currentColor" />
        ))}
      </g>
      <g transform="rotate(24)">
        <rect x="-5" y="-2" width="10" height="42" rx="5" fill="currentColor" />
        <ellipse cx="0" cy="-24" rx="13.5" ry="23" fill="none" stroke="currentColor" strokeWidth="2.8" />
        <ellipse cx="0" cy="-24" rx="7" ry="23" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M 0 -47 L 0 -2" stroke="currentColor" strokeWidth="2" />
      </g>
    </g>
  );
}

/** Silber: Kochtopf mit Dampf. */
function EmblemSilber() {
  return (
    <g>
      <path d="M -34 -8 q -10 0 -10 10" fill="none" stroke="currentColor" strokeWidth="3.4" />
      <path d="M 34 -8 q 10 0 10 10" fill="none" stroke="currentColor" strokeWidth="3.4" />
      <rect x="-32" y="-10" width="64" height="10" rx="4.5" fill="currentColor" />
      <path d="M -27 0 L -23 34 q 0 5 5 5 L 18 39 q 5 0 5 -5 L 27 0 Z" fill="currentColor" />
      <path d="M -16 -18 q 6 -9 0 -18" fill="none" stroke="currentColor" strokeWidth="2.6" opacity="0.85" />
      <path d="M 0 -20 q 6 -10 0 -20" fill="none" stroke="currentColor" strokeWidth="2.6" opacity="0.85" />
      <path d="M 16 -18 q 6 -9 0 -18" fill="none" stroke="currentColor" strokeWidth="2.6" opacity="0.85" />
    </g>
  );
}

/** Gold: Krone über einem Teller. */
function EmblemGold() {
  return (
    <g>
      <path d="M -32 4 L -32 -22 L -15 -5 L 0 -26 L 15 -5 L 32 -22 L 32 4 Z" fill="currentColor" />
      <rect x="-32" y="7" width="64" height="6" rx="3" fill="currentColor" />
      <ellipse cx="0" cy="28" rx="32" ry="8" fill="none" stroke="currentColor" strokeWidth="2.8" />
      <ellipse cx="0" cy="28" rx="20" ry="4.6" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.8" />
    </g>
  );
}

/** Prisma: geschliffene Raute mit Lichtbrechung. */
function EmblemPrisma() {
  return (
    <g>
      <path d="M 0 -42 L 32 0 L 0 42 L -32 0 Z" fill="currentColor" opacity="0.92" />
      <path
        d="M 0 -42 L 0 42 M -32 0 L 32 0 M 0 -42 L 32 0 M 0 -42 L -32 0"
        stroke="#0b0d10"
        strokeWidth="1.4"
        opacity="0.55"
      />
      <path d="M 0 -26 L 19 0 L 0 26 L -19 0 Z" fill="none" stroke="#0b0d10" strokeWidth="1.1" opacity="0.45" />
      <path d="M -32 0 L 0 42 L 32 0" fill="none" stroke="#f2efe9" strokeWidth="0.9" opacity="0.35" />
    </g>
  );
}

const EMBLEMS: Record<PackTier, () => React.ReactElement> = {
  bronze: EmblemBronze,
  silber: EmblemSilber,
  gold: EmblemGold,
  prisma: EmblemPrisma,
};

export default function PackFoil({
  tier,
  serial,
  dateLabel,
  owned,
  phase,
  progress,
  variant = "phone",
}: {
  tier: PackTier;
  serial: string;
  dateLabel: string;
  owned: number;
  phase: FoilPhase;
  progress: number;
  variant?: "phone" | "tv";
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const noiseId = `noise-${uid}`;
  const guillocheId = `guilloche-${uid}`;
  const dotsId = `dots-${uid}`;
  const sheenId = `sheen-${uid}`;
  const vignetteId = `vignette-${uid}`;
  const metalL = `metalL-${uid}`;
  const metalR = `metalR-${uid}`;
  const insideId = `inside-${uid}`;
  const tearClip = `tearclip-${uid}`;
  const Emblem = EMBLEMS[tier];
  const p = Math.max(0, Math.min(1, progress));
  const open = phase === "offen" || phase === "karten";
  // Die Lasche bleibt mit ihrer Unterkante an der Risslinie.
  const crimpShift = ((6 + p * 332) / 34) * 100;

  return (
    <div
      className={`foil foil--${variant} foil--${tier}`}
      data-phase={phase}
      style={{ "--p": p } as React.CSSProperties}
    >
      <svg className="foil__art" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
        <defs>
          <filter id={noiseId} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <pattern id={guillocheId} width="60" height="26" patternUnits="userSpaceOnUse">
            <path d="M 0 13 q 15 -13 30 0 q 15 13 30 0" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.5" />
            <path d="M 0 19 q 15 -13 30 0 q 15 13 30 0" fill="none" stroke="#c9a227" strokeWidth="0.4" opacity="0.35" />
          </pattern>
          <pattern id={dotsId} width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="1.4" cy="1.4" r="0.75" fill="#c9a227" />
          </pattern>
          <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f2efe9" stopOpacity="0.18" />
            <stop offset="0.45" stopColor="#c9a227" stopOpacity="0.08" />
            <stop offset="1" stopColor="#f2efe9" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={vignetteId} cx="0.5" cy="0.5" r="0.72">
            <stop offset="0.55" stopColor="#0b0d10" stopOpacity="0" />
            <stop offset="1" stopColor="#0b0d10" stopOpacity="0.55" />
          </radialGradient>
          <linearGradient id={metalL} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#f2efe9" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#0b0d10" stopOpacity="0.95" />
            <stop offset="1" stopColor="#c9a227" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient id={metalR} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#c9a227" stopOpacity="0.4" />
            <stop offset="0.55" stopColor="#0b0d10" stopOpacity="0.95" />
            <stop offset="1" stopColor="#f2efe9" stopOpacity="0.55" />
          </linearGradient>
        </defs>

        {/* Folie: dunkler Grund, Licht von links oben, feine Maserung. */}
        <rect width="300" height="400" fill="#0b0d10" />
        <rect width="300" height="400" fill={`url(#${sheenId})`} opacity="0.6" />
        <rect width="300" height="400" filter={`url(#${noiseId})`} opacity="0.055" />
        <rect x="16" y="48" width="268" height="324" fill={`url(#${guillocheId})`} opacity="0.22" />
        <rect x="16" y="48" width="268" height="324" fill={`url(#${dotsId})`} opacity="0.1" />
        <rect width="300" height="400" fill={`url(#${vignetteId})`} />

        {/* Doppelrand mit Zierwinkeln. */}
        <rect x="16" y="48" width="268" height="324" fill="none" stroke="#c9a227" strokeWidth="1" opacity="0.8" />
        <rect x="20" y="52" width="260" height="316" fill="none" stroke="#c9a227" strokeWidth="0.5" opacity="0.45" />
        {[
          [16, 48, 1, 1],
          [284, 48, -1, 1],
          [16, 372, 1, -1],
          [284, 372, -1, -1],
        ].map(([x, y, sx, sy]) => (
          <path
            key={`${x}-${y}`}
            d={`M ${x} ${y + sy * 16} L ${x} ${y} L ${x + sx * 16} ${y}`}
            fill="none"
            stroke="#c9a227"
            strokeWidth="2.2"
            opacity="0.9"
          />
        ))}

        {/* Emblem mit Prägung: heller Grat oben links, Schatten unten rechts. */}
        <g transform="translate(150 150)">
          <g color="#c9a227">
            <GuillocheRing radius={82} />
          </g>
          <g transform="scale(1.34)">
            <g transform="translate(-1.6 -1.6)" color="#f2efe9" opacity="0.55">
              <Emblem />
            </g>
            <g transform="translate(1.6 1.6)" color="#0b0d10" opacity="0.65">
              <Emblem />
            </g>
            <g color="#c9a227">
              <Emblem />
            </g>
            <g color="#c9a227" opacity="0.5" fill="none" stroke="currentColor" strokeWidth="0.8">
              <Emblem />
            </g>
          </g>
        </g>

        {/* Tiername, Linie, Zeile. */}
        <text
          x="150"
          y="264"
          textAnchor="middle"
          fill="#c9a227"
          fontFamily="var(--font-head, Georgia, serif)"
          fontSize="34"
          letterSpacing="2.5"
        >
          {TIER_WORD[tier]}
        </text>
        <line x1="105" y1="276" x2="195" y2="276" stroke="#c9a227" strokeWidth="0.8" opacity="0.7" />
        <text x="150" y="302" textAnchor="middle" fill="#f2efe9" fontSize="28" opacity="0.8">
          Sieben Karten
        </text>

        {/* Seriennummer, Datum, sieben Marken. */}
        <text
          x="150"
          y="330"
          textAnchor="middle"
          fill="#f2efe9"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          fontSize="28"
          letterSpacing="0.6"
          opacity="0.62"
        >
          {serial}
        </text>
        <text x="150" y="356" textAnchor="middle" fill="#f2efe9" fontSize="28" opacity="0.5">
          {dateLabel}
        </text>
        <g>
          {Array.from({ length: 7 }, (_, mark) => (
            <rect
              key={mark}
              x={93 + mark * 17}
              y="364"
              width="12"
              height="4"
              rx="1"
              fill={mark < owned ? "#c9a227" : "#f2efe9"}
              opacity={mark < owned ? 0.95 : 0.18}
            />
          ))}
        </g>

        {/* Perforation: sichtbar, bevor gezogen wird. */}
        <path
          d={tearPath(0)}
          fill="none"
          stroke="#c9a227"
          strokeWidth="0.9"
          opacity={phase === "zu" ? 0.7 : 0}
          strokeDasharray="2 2"
        />

        {/* Untere Siegelkante. */}
        <path d={bottomCrimp()} fill="#0b0d10" />
        <path d={bottomCrimp()} fill="none" stroke="#c9a227" strokeWidth="0.6" opacity="0.45" />
        <line x1="0" y1="379" x2="300" y2="379" stroke="#c9a227" strokeWidth="0.5" opacity="0.4" />

        {/* Metallkante links und rechts. */}
        <rect x="0" y="0" width="3" height="400" fill={`url(#${metalL})`} />
        <rect x="297" y="0" width="3" height="400" fill={`url(#${metalR})`} />
      </svg>

      {/* Innenfläche beim Öffnen: dunkel mit feinem Raster und Messingkante. */}
      <svg className="foil__tear" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
        <defs>
          <pattern id={insideId} width="12" height="12" patternUnits="userSpaceOnUse">
            <path d="M 0 6 H 12 M 6 0 V 12" stroke="#c9a227" strokeWidth="0.3" opacity="0.35" />
          </pattern>
          <clipPath id={tearClip}>
            <path d={`${tearPath(p)} L 300 0 L 0 0 Z`} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${tearClip})`}>
          <rect width="300" height="400" fill="#0b0d10" />
          <rect width="300" height="400" fill={`url(#${insideId})`} opacity="0.5" />
          <rect width="300" height="400" fill={`url(#${vignetteId})`} opacity="0.8" />
        </g>
        <path d={tearPath(p)} fill="none" stroke="#c9a227" strokeWidth="1.6" opacity="0.9" />
        <path d={tearPath(p)} fill="none" stroke="#f2efe9" strokeWidth="0.5" opacity="0.35" />
      </svg>

      {/* Crimp-Siegel: der Griff. */}
      <div className="foil__crimp" style={{ transform: `translateY(${crimpShift}%)` }} aria-hidden>
        <svg viewBox="0 0 300 34" preserveAspectRatio="none">
          <path d={crimpPath()} fill="#0b0d10" />
          <path d={crimpEdge()} fill="none" stroke="#c9a227" strokeWidth="0.8" opacity="0.7" />
          {[10, 14, 18, 22, 26, 30].map((y) => (
            <line key={y} x1="0" y1={y} x2="300" y2={y} stroke="#f2efe9" strokeWidth="0.6" opacity="0.18" />
          ))}
          <line x1="0" y1="33" x2="300" y2="33" stroke="#c9a227" strokeWidth="0.6" opacity="0.5" />
        </svg>
      </div>

      {/* Schattenkante unter dem Crimp. */}
      <div className="foil__crimp-shadow" aria-hidden />

      {/* Glanz: einmal beim Laden, danach bei Berührung und Zug. */}
      <div className="foil__sheen" aria-hidden />

      {open ? (
        <div className="foil__opening" aria-hidden>
          {Array.from({ length: 7 }, (_, slot) => (
            <span key={slot} style={{ "--slot": slot } as React.CSSProperties} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
