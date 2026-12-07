/**
 * Porträt aus dem Seed: Kopf und Schultern als reine SVG-Flächen in den
 * Hausfarben. Kein Zufall, kein Bild – derselbe Seed ergibt immer dasselbe
 * Gesicht, ob am Handy oder am Fernseher.
 */
import {
  avatarColors,
  optionFor,
  parseAvatarSeed,
  patternId,
  type Avatar,
} from "@/lib/avatar";

const INK = "#0b0d10";
const SURFACE = "#14181d";
const TEXT = "#f2efe9";
const ACCENT = "#c9a227";

export interface AvatarPortraitProps {
  /** Der gespeicherte Seed; ohne gültigen Seed kommt die Standardfigur. */
  seed?: string | null;
  /** Alternativ eine bereits gelesene Figur (Editor-Vorschau). */
  avatar?: Avatar;
  className?: string;
  /** Vorlesehilfe; leer lassen heißt: dekorativ, Text steht daneben. */
  label?: string;
}

function FaceShape({ id, color }: { id: string; color: string }) {
  if (id === "eckig") {
    return <rect x="26" y="26" width="48" height="52" rx="14" fill={color} />;
  }
  if (id === "oval") {
    return <ellipse cx="50" cy="52" rx="21" ry="28" fill={color} />;
  }
  return <ellipse cx="50" cy="52" rx="25" ry="26" fill={color} />;
}

function Hair({ style, color }: { style: string; color: string }) {
  if (style === "glatze") {
    return (
      <path
        d="M32 38c4-10 32-10 36 0"
        fill="none"
        stroke={TEXT}
        strokeOpacity="0.25"
        strokeWidth="2"
        strokeLinecap="round"
      />
    );
  }
  if (style === "lang") {
    return (
      <>
        <path d="M23 50c0-18 12-26 27-26s27 8 27 26v18h-9V50H32v18h-9z" fill={color} />
        <path d="M23 50c2-16 13-24 27-24s25 8 27 24c-6-10-16-14-27-14S29 40 23 50z" fill={color} />
      </>
    );
  }
  if (style === "bob") {
    return <path d="M24 52c0-17 11-26 26-26s26 9 26 26c0 6-3 8-6 8h-6V46H36v14h-6c-3 0-6-2-6-8z" fill={color} />;
  }
  if (style === "lockig") {
    return (
      <g fill={color}>
        <circle cx="34" cy="38" r="9" />
        <circle cx="46" cy="31" r="10" />
        <circle cx="58" cy="31" r="10" />
        <circle cx="68" cy="39" r="8" />
        <circle cx="30" cy="48" r="7" />
        <circle cx="71" cy="48" r="7" />
      </g>
    );
  }
  if (style === "zopf") {
    return (
      <g fill={color}>
        <path d="M25 48c0-16 11-24 25-24s25 8 25 24c-5-9-14-13-25-13S30 39 25 48z" />
        <circle cx="74" cy="46" r="6" />
        <circle cx="78" cy="56" r="5" />
      </g>
    );
  }
  return <path d="M25 48c0-16 11-24 25-24s25 8 25 24c-5-9-14-13-25-13S30 39 25 48z" fill={color} />;
}

function Hat({ id, color }: { id: string; color: string }) {
  if (id === "kappe") {
    return (
      <g>
        <path d="M26 34c2-12 12-18 24-18s22 6 24 18z" fill={color} />
        <rect x="68" y="30" width="18" height="5" rx="2.5" fill={color} />
      </g>
    );
  }
  if (id === "muetze") {
    return (
      <g>
        <path d="M26 34c2-13 12-19 24-19s22 6 24 19z" fill={color} />
        <rect x="24" y="32" width="52" height="7" rx="3.5" fill={TEXT} fillOpacity="0.18" />
      </g>
    );
  }
  if (id === "zylinder") {
    return (
      <g fill={color}>
        <rect x="34" y="6" width="32" height="24" rx="3" />
        <rect x="26" y="28" width="48" height="5" rx="2.5" />
        <rect x="34" y="22" width="32" height="4" fill={ACCENT} />
      </g>
    );
  }
  if (id === "stirnband") {
    return <rect x="25" y="30" width="50" height="6" rx="3" fill={color} />;
  }
  return null;
}

function Eyes({ id, ink }: { id: string; ink: string }) {
  if (id === "zwinker") {
    return (
      <g>
        <circle cx="41" cy="52" r="3.4" fill={ink} />
        <path d="M56 52h8" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    );
  }
  if (id === "schmal") {
    return (
      <g stroke={ink} strokeWidth="2.6" strokeLinecap="round">
        <path d="M36 52h10" />
        <path d="M54 52h10" />
      </g>
    );
  }
  const r = id === "gross" ? 4.4 : 3.4;
  return (
    <g fill={ink}>
      <circle cx="41" cy="52" r={r} />
      <circle cx="59" cy="52" r={r} />
    </g>
  );
}

function Brows({ id, color }: { id: string; color: string }) {
  if (id === "gewoelbt") {
    return (
      <g stroke={color} strokeWidth="2.6" fill="none" strokeLinecap="round">
        <path d="M35 45c2-3 6-4 10-2" />
        <path d="M55 43c4-2 8-1 10 2" />
      </g>
    );
  }
  if (id === "buschig") {
    return (
      <g stroke={color} strokeWidth="4.4" strokeLinecap="round">
        <path d="M35 45h10" />
        <path d="M55 45h10" />
      </g>
    );
  }
  if (id === "hoch") {
    return (
      <g stroke={color} strokeWidth="2.6" strokeLinecap="round">
        <path d="M35 44l10-3" />
        <path d="M55 41l10 3" />
      </g>
    );
  }
  return (
    <g stroke={color} strokeWidth="2.6" strokeLinecap="round">
      <path d="M35 45h10" />
      <path d="M55 45h10" />
    </g>
  );
}

function Mouth({ id, ink }: { id: string; ink: string }) {
  if (id === "breit") {
    return <path d="M40 64c4 6 16 6 20 0z" fill={ink} />;
  }
  if (id === "klein") {
    return <path d="M47 65h6" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />;
  }
  if (id === "grinsen") {
    return (
      <path
        d="M41 63c3 5 15 5 18 0"
        fill="none"
        stroke={ink}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    );
  }
  return (
    <path d="M42 64c2 4 14 4 16 0" fill="none" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
  );
}

function Beard({ id, color }: { id: string; color: string }) {
  if (id === "schnauzer") {
    return <rect x="42" y="60" width="16" height="3.4" rx="1.7" fill={color} />;
  }
  if (id === "bart") {
    return <path d="M42 66c2 6 14 6 16 0c-1 9-15 9-16 0z" fill={color} />;
  }
  if (id === "vollbart") {
    return <path d="M30 54c0 16 8 24 20 24s20-8 20-24c-4 8-10 12-20 12s-16-4-20-12z" fill={color} />;
  }
  return null;
}

function Glasses({ id }: { id: string }) {
  if (id === "keine") return null;
  if (id === "sonnenbrille") {
    return (
      <g fill={INK}>
        <rect x="33" y="46" width="16" height="11" rx="4" />
        <rect x="51" y="46" width="16" height="11" rx="4" />
        <rect x="48" y="49" width="4" height="2" />
      </g>
    );
  }
  if (id === "eckig") {
    return (
      <g fill="none" stroke={ACCENT} strokeWidth="2">
        <rect x="33" y="46" width="15" height="11" rx="2" />
        <rect x="52" y="46" width="15" height="11" rx="2" />
        <path d="M48 51h4" />
      </g>
    );
  }
  return (
    <g fill="none" stroke={ACCENT} strokeWidth="2">
      <circle cx="41" cy="52" r="7.5" />
      <circle cx="59" cy="52" r="7.5" />
      <path d="M48.5 52h3" />
    </g>
  );
}

/** Muster auf dem Shirt – dieselbe Auswahl wie im Editor. */
function ShirtPattern({ pattern, id }: { pattern: string; id: string }) {
  if (pattern === "solid") return null;
  const clip = `url(#${id})`;
  if (pattern === "stripes") {
    return (
      <g clipPath={clip} opacity="0.35">
        {[74, 82, 90, 98].map((y) => (
          <rect key={y} x="8" y={y} width="84" height="4" fill={INK} />
        ))}
      </g>
    );
  }
  if (pattern === "dots") {
    return (
      <g clipPath={clip} opacity="0.4" fill={INK}>
        {[76, 88, 100].map((y) =>
          [20, 34, 48, 62, 76].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" />),
        )}
      </g>
    );
  }
  return (
    <g clipPath={clip} opacity="0.35" stroke={INK} strokeWidth="2">
      {[62, 72, 82, 92, 102].map((v) => (
        <path key={`v${v}`} d={`M${v} 70V102`} />
      ))}
      {[78, 88, 98].map((v) => (
        <path key={`h${v}`} d={`M10 ${v}H90`} />
      ))}
    </g>
  );
}

export default function AvatarPortrait({
  seed,
  avatar: given,
  className,
  label,
}: AvatarPortraitProps) {
  const avatar = given ?? parseAvatarSeed(seed);
  const colors = avatarColors(avatar);
  const pattern = patternId(avatar);
  const hair = optionFor("hair", avatar).id;
  const hat = optionFor("hat", avatar);
  const clipId = `portrait-shirt-${pattern}`;

  return (
    <svg
      viewBox="0 0 100 100"
      className={["avatar-portrait", className].filter(Boolean).join(" ")}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M14 100c0-16 10-25 20-28h32c10 3 20 12 20 28z" />
        </clipPath>
      </defs>

      <rect x="0" y="0" width="100" height="100" rx="16" fill={SURFACE} />

      {/* Schultern und Shirt */}
      <path d="M14 100c0-16 10-25 20-28h32c10 3 20 12 20 28z" fill={colors.shirt} />
      <ShirtPattern pattern={pattern} id={clipId} />
      <path
        d="M50 72v28"
        stroke={INK}
        strokeOpacity="0.18"
        strokeWidth="1.5"
        fill="none"
      />

      {/* Hals */}
      <rect x="44" y="66" width="12" height="12" rx="4" fill={colors.skin} />

      {/* Ohren */}
      <circle cx="24" cy="55" r="5" fill={colors.skin} />
      <circle cx="76" cy="55" r="5" fill={colors.skin} />

      <FaceShape id={optionFor("face", avatar).id} color={colors.skin} />

      <Hair style={hair} color={colors.hair} />

      <Brows id={optionFor("brows", avatar).id} color={colors.hair} />
      <Eyes id={optionFor("eyes", avatar).id} ink={INK} />

      {/* Nase */}
      <path
        d="M50 55v6"
        stroke={INK}
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />

      <Mouth id={optionFor("mouth", avatar).id} ink={INK} />
      <Beard id={optionFor("beard", avatar).id} color={colors.hair} />
      <Glasses id={optionFor("glasses", avatar).id} />
      <Hat id={hat.id} color={hat.color ?? ACCENT} />
    </svg>
  );
}
