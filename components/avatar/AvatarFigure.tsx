/**
 * Kleine Ganzkörperform fürs Spielbrett – dieselben Werte wie das Porträt,
 * nur von Kopf bis Fuß. Die Körpergröße skaliert die Figur um ihre Standlinie.
 */
import {
  avatarColors,
  optionFor,
  parseAvatarSeed,
  patternId,
  type Avatar,
} from "@/lib/avatar";

const INK = "#0b0d10";
const TEXT = "#f2efe9";

const SCALE: Record<string, number> = { klein: 0.86, mittel: 1, gross: 1.12 };

export interface AvatarFigureProps {
  seed?: string | null;
  avatar?: Avatar;
  className?: string;
  label?: string;
}

export default function AvatarFigure({ seed, avatar: given, className, label }: AvatarFigureProps) {
  const avatar = given ?? parseAvatarSeed(seed);
  const colors = avatarColors(avatar);
  const pattern = patternId(avatar);
  const hair = optionFor("hair", avatar).id;
  const hat = optionFor("hat", avatar);
  const scale = SCALE[optionFor("height", avatar).id] ?? 1;
  const clipId = `figure-shirt-${pattern}`;

  return (
    <svg
      viewBox="0 0 44 100"
      className={["avatar-figure", className].filter(Boolean).join(" ")}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M12 40c0-5 4-8 7-9h6c3 1 7 4 7 9v26c0 3-2 5-4 5H16c-2 0-4-2-4-5z" />
        </clipPath>
      </defs>

      <g transform={`translate(22 100) scale(${scale}) translate(-22 -100)`}>
        {/* Beine */}
        <rect x="15" y="66" width="6" height="26" rx="2.5" fill={TEXT} fillOpacity="0.22" />
        <rect x="23" y="66" width="6" height="26" rx="2.5" fill={TEXT} fillOpacity="0.22" />
        <rect x="14" y="89" width="8" height="4" rx="2" fill={INK} />
        <rect x="22" y="89" width="8" height="4" rx="2" fill={INK} />

        {/* Arme */}
        <rect x="6" y="42" width="5" height="24" rx="2.5" fill={colors.shirt} />
        <rect x="33" y="42" width="5" height="24" rx="2.5" fill={colors.shirt} />
        <circle cx="8.5" cy="67" r="2.8" fill={colors.skin} />
        <circle cx="35.5" cy="67" r="2.8" fill={colors.skin} />

        {/* Rumpf */}
        <path d="M12 40c0-5 4-8 7-9h6c3 1 7 4 7 9v26c0 3-2 5-4 5H16c-2 0-4-2-4-5z" fill={colors.shirt} />
        {pattern === "stripes" ? (
          <g clipPath={`url(#${clipId})`} opacity="0.35">
            {[48, 54, 60, 66].map((y) => (
              <rect key={y} x="10" y={y} width="24" height="3" fill={INK} />
            ))}
          </g>
        ) : null}
        {pattern === "dots" ? (
          <g clipPath={`url(#${clipId})`} opacity="0.4" fill={INK}>
            {[46, 54, 62].map((y) =>
              [16, 22, 28].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />),
            )}
          </g>
        ) : null}
        {pattern === "checks" ? (
          <g clipPath={`url(#${clipId})`} opacity="0.35" stroke={INK} strokeWidth="1.4">
            {[18, 24, 30].map((x) => (
              <path key={`v${x}`} d={`M${x} 30V72`} />
            ))}
            {[46, 54, 62].map((y) => (
              <path key={`h${y}`} d={`M10 ${y}H34`} />
            ))}
          </g>
        ) : null}

        {/* Hals und Kopf */}
        <rect x="19" y="25" width="6" height="5" rx="2" fill={colors.skin} />
        <ellipse cx="22" cy="18" rx="8" ry="9" fill={colors.skin} />

        {/* Haare nach Form */}
        {hair === "glatze" ? null : hair === "zopf" ? (
          <g fill={colors.hair}>
            <path d="M14 16c0-6 4-9 8-9s8 3 8 9c-2-4-5-5-8-5s-6 1-8 5z" />
            <circle cx="30" cy="15" r="3" />
          </g>
        ) : hair === "lang" ? (
          <path d="M13 20c0-8 4-12 9-12s9 4 9 12v10h-3V20h-12v10h-3z" fill={colors.hair} />
        ) : hair === "bob" ? (
          <path d="M13 20c0-8 4-12 9-12s9 4 9 12c0 3-1 4-3 4h-2v-6H18v6h-2c-2 0-3-1-3-4z" fill={colors.hair} />
        ) : hair === "lockig" ? (
          <g fill={colors.hair}>
            <circle cx="16" cy="13" r="4" />
            <circle cx="22" cy="10" r="4.5" />
            <circle cx="28" cy="13" r="4" />
          </g>
        ) : (
          <path d="M14 16c0-6 4-9 8-9s8 3 8 9c-2-4-5-5-8-5s-6 1-8 5z" fill={colors.hair} />
        )}

        {/* Augen als zwei dunkle Punkte, damit die Form am TV lesbar bleibt */}
        <circle cx="19" cy="18" r="1.2" fill={INK} />
        <circle cx="25" cy="18" r="1.2" fill={INK} />

        {optionFor("glasses", avatar).id !== "keine" ? (
          <rect
            x="16"
            y="16"
            width="12"
            height="4"
            rx="2"
            fill="none"
            stroke={TEXT}
            strokeWidth="1"
            opacity="0.7"
          />
        ) : null}

        {optionFor("beard", avatar).id !== "keine" ? (
          <path d="M18 22c1 3 7 3 8 0" stroke={colors.hair} strokeWidth="2" fill="none" strokeLinecap="round" />
        ) : null}

        <Hat id={hat.id} color={hat.color ?? "#c9a227"} />
      </g>
    </svg>
  );
}

function Hat({ id, color }: { id: string; color: string }) {
  if (id === "kappe") {
    return (
      <g>
        <path d="M14 10c1-5 4-7 8-7s7 2 8 7z" fill={color} />
        <rect x="28" y="8" width="6" height="2" rx="1" fill={color} />
      </g>
    );
  }
  if (id === "muetze") {
    return (
      <g>
        <path d="M14 10c1-6 4-8 8-8s7 2 8 8z" fill={color} />
        <rect x="13" y="9" width="18" height="2.6" rx="1.3" fill={TEXT} fillOpacity="0.2" />
      </g>
    );
  }
  if (id === "zylinder") {
    return (
      <g fill={color}>
        <rect x="17" y="1" width="10" height="7" rx="1" />
        <rect x="14" y="8" width="16" height="2" rx="1" />
      </g>
    );
  }
  if (id === "stirnband") {
    return <rect x="14" y="9" width="16" height="2.4" rx="1.2" fill={color} />;
  }
  return null;
}
