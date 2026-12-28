/**
 * Sechs Kategorie-Kartenrücken für Activity, je Thema eines der Bibliothek:
 * Alltag, Wortspiel, Sport & Körper, Technik & IT, Filme & Serien, Reise & Essen.
 * Reines SVG im Messing-Stil von `card-back.jpg` (3:4, 660×880), ohne neue
 * Bilddatei und ohne Begriffstext – am TV und am Handy wird nie der Begriff
 * verraten. Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import type { ReactNode } from "react";
import {
  BEGRIFF_KATEGORIEN,
  BEGRIFF_KATEGORIE_LABEL,
  type BegriffKategorie,
} from "@/lib/activity/begriffe";

function istThema(wert: string | null | undefined): wert is BegriffKategorie {
  return typeof wert === "string" && (BEGRIFF_KATEGORIEN as readonly string[]).includes(wert);
}

function motiv(thema: BegriffKategorie): ReactNode {
  switch (thema) {
    case "alltag":
      return (
        <>
          <path d="M246 410 L330 334 L414 410" />
          <path d="M268 398 V482 H392 V398" />
          <path d="M314 482 V430 H346 V482" />
          <path d="M380 372 V332 H398 V388" />
          <circle cx="330" cy="388" r="12" fill="#c9a227" fillOpacity="0.22" />
        </>
      );
    case "wortspiel":
      return (
        <>
          <rect x="228" y="328" width="152" height="108" rx="24" fill="#0b0d10" />
          <path d="M264 436 L250 470 L288 436" fill="#0b0d10" />
          <rect x="336" y="382" width="142" height="100" rx="22" fill="#0b0d10" />
          <path d="M432 482 L448 512 L404 482" fill="#0b0d10" />
          <path d="M284 362 H330" />
          <path d="M284 388 H316" />
          <path d="M362 418 H454" />
          <path d="M362 442 H426" />
          <path d="M362 466 H408" />
        </>
      );
    case "sport-koerper":
      return (
        <>
          <circle cx="330" cy="410" r="80" />
          <path d="M250 410 H410" />
          <path d="M330 330 C284 368 284 452 330 490" />
          <path d="M330 330 C376 368 376 452 330 490" />
          <path d="M240 356 L214 338" />
          <path d="M240 464 L214 482" />
        </>
      );
    case "technik-it":
      return (
        <>
          <rect x="274" y="354" width="112" height="112" rx="16" />
          <rect x="298" y="378" width="64" height="64" rx="8" fill="#c9a227" fillOpacity="0.16" />
          <path d="M252 382 H274 M252 410 H274 M252 438 H274 M386 382 H408 M386 410 H408 M386 438 H408" />
          <path d="M306 332 V354 M330 332 V354 M354 332 V354 M306 466 V488 M330 466 V488 M354 466 V488" />
          <circle cx="330" cy="410" r="12" fill="#c9a227" fillOpacity="0.5" />
        </>
      );
    case "filme-serien":
      return (
        <>
          <rect x="240" y="386" width="180" height="108" rx="12" fill="#0b0d10" />
          <path d="M242 370 L416 336 L430 372 L256 406 Z" fill="#0b0d10" />
          <path d="M274 364 L294 400 M318 356 L338 392 M362 347 L382 383" />
          <path d="M314 416 L362 440 L314 464 Z" fill="#c9a227" fillOpacity="0.85" />
        </>
      );
    case "reise-essen":
      return (
        <>
          <rect x="244" y="366" width="172" height="126" rx="18" />
          <path d="M296 366 V348 Q296 332 312 332 H348 Q364 332 364 348 V366" />
          <path d="M284 366 V492 M376 366 V492" />
          <circle cx="330" cy="430" r="26" fill="#0b0d10" />
          <path d="M316 430 H344 M330 416 V444" />
          <circle cx="262" cy="500" r="7" fill="#c9a227" fillOpacity="0.7" />
          <circle cx="398" cy="500" r="7" fill="#c9a227" fillOpacity="0.7" />
        </>
      );
  }
}

export default function ActivityKartenruecken({
  thema,
  className,
}: {
  thema?: string | null;
  className?: string;
}) {
  const safe: BegriffKategorie = istThema(thema) ? thema : "alltag";
  const label = BEGRIFF_KATEGORIE_LABEL[safe];
  return (
    <svg
      className={className}
      viewBox="0 0 660 880"
      role="img"
      aria-label={`Kartenrücken ${label}`}
      data-kartenruecken-thema={safe}
      preserveAspectRatio="xMidYMid meet"
      focusable="false"
    >
      <defs>
        <pattern
          id={`karten-leder-${safe}`}
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <path d="M0 0 V18" stroke="#9aa3ad" strokeWidth="1" strokeOpacity="0.1" />
        </pattern>
        <radialGradient id={`karten-licht-${safe}`} cx="50%" cy="42%" r="68%">
          <stop offset="0%" stopColor="#c9a227" stopOpacity="0.16" />
          <stop offset="55%" stopColor="#c9a227" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#0b0d10" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`karten-glanz-${safe}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2efe9" stopOpacity="0.07" />
          <stop offset="42%" stopColor="#f2efe9" stopOpacity="0" />
          <stop offset="100%" stopColor="#0b0d10" stopOpacity="0.65" />
        </linearGradient>
      </defs>
      <rect width="660" height="880" rx="46" fill="#0b0d10" />
      <rect x="10" y="10" width="640" height="860" rx="38" fill="#0b0d10" />
      <rect x="10" y="10" width="640" height="860" rx="38" fill={`url(#karten-leder-${safe})`} />
      <rect x="10" y="10" width="640" height="860" rx="38" fill={`url(#karten-licht-${safe})`} />
      <rect x="10" y="10" width="640" height="860" rx="38" fill={`url(#karten-glanz-${safe})`} />
      <rect x="40" y="40" width="580" height="800" rx="28" fill="none" stroke="#c9a227" strokeWidth="4" />
      <rect
        x="56"
        y="56"
        width="548"
        height="768"
        rx="20"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.5"
        strokeOpacity="0.55"
      />
      <path d="M300 104 L330 88 L360 104 L330 120 Z" fill="#c9a227" fillOpacity="0.85" />
      <path d="M210 104 H286 M374 104 H450" stroke="#c9a227" strokeWidth="2" strokeOpacity="0.55" />
      <path d="M300 792 L330 808 L360 792 L330 776 Z" fill="#c9a227" fillOpacity="0.55" />
      <path d="M226 792 H286 M374 792 H434" stroke="#c9a227" strokeWidth="2" strokeOpacity="0.45" />
      <circle cx="330" cy="410" r="170" fill="#0b0d10" fillOpacity="0.62" stroke="#c9a227" strokeWidth="3" strokeOpacity="0.62" />
      <circle
        cx="330"
        cy="410"
        r="154"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.5"
        strokeOpacity="0.45"
        strokeDasharray="5 10"
      />
      <g
        fill="none"
        stroke="#c9a227"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {motiv(safe)}
      </g>
    </svg>
  );
}
