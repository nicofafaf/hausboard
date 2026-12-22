import type { ChestId } from "@/lib/kisten/staffel";

/**
 * Jede Kiste als eigene Zeichnung: Umriss, Material, Beschlag und Licht.
 * Kein Bild, keine Datei, kein Emoji. Die Stufe zeigt sich in der Materie:
 * matt (Nachttisch, Alltag), Messing (Feierabend, Festtag), poliertes Gold.
 */
export default function ChestArt({
  chestId,
  open = false,
  className,
}: {
  chestId: ChestId;
  open?: boolean;
  className?: string;
}) {
  const uid = `ca-${chestId}`;
  return (
    <svg
      className={`chestart chestart--${chestId}${open ? " is-open" : ""}${className ? ` ${className}` : ""}`}
      viewBox="0 0 320 260"
      role="img"
      aria-label={`Kiste: ${chestId}`}
      data-chest={chestId}
    >
      <defs>
        <radialGradient id={`${uid}-glow`} cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#f2efe9" stopOpacity="0.5" />
          <stop offset="45%" stopColor="#c9a227" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0b0d10" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-prism`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#c9a227" />
          <stop offset="25%" stopColor="#f2efe9" />
          <stop offset="50%" stopColor="#9aa3ad" />
          <stop offset="75%" stopColor="#f2efe9" />
          <stop offset="100%" stopColor="#9aa3ad" />
        </linearGradient>
        <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
          {chestId === "mythic" ? (
            <>
              <stop offset="0%" stopColor="#1e252e" />
              <stop offset="45%" stopColor="#0b0d10" />
              <stop offset="100%" stopColor="#0b0d10" />
            </>
          ) : chestId === "regenbogen" ? (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="45%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : chestId === "gold" ? (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="38%" stopColor="#c9a227" />
              <stop offset="62%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : chestId === "festtag" || chestId === "feierabend" ? (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="45%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#0b0d10" />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${uid}-lid`} x1="0" y1="0" x2="1" y2="1">
          {chestId === "mythic" ? (
            <>
              <stop offset="0%" stopColor="#1e252e" />
              <stop offset="50%" stopColor="#0b0d10" />
              <stop offset="100%" stopColor="#0b0d10" />
            </>
          ) : chestId === "regenbogen" ? (
            <>
              <stop offset="0%" stopColor="#f2efe9" />
              <stop offset="40%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : chestId === "gold" ? (
            <>
              <stop offset="0%" stopColor="#f2efe9" />
              <stop offset="35%" stopColor="#c9a227" />
              <stop offset="70%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : chestId === "festtag" || chestId === "feierabend" ? (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="55%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#c9a227" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#c9a227" />
              <stop offset="100%" stopColor="#0b0d10" />
            </>
          )}
        </linearGradient>
      </defs>

      <ellipse cx="160" cy="222" rx="124" ry="20" fill="#0b0d10" opacity="0.65" />
      {open ? (
        <g className="chestart__light" aria-hidden>
          <ellipse cx="160" cy="96" rx="128" ry="86" fill={`url(#${uid}-glow)`} />
          <path d="M 132 92 L 188 92 L 232 10 L 88 10 Z" fill="#f2efe9" opacity="0.14" />
          <path d="M 148 92 L 172 92 L 202 18 L 118 18 Z" fill="#f2efe9" opacity="0.22" />
        </g>
      ) : null}

      {chestId === "nachttisch" ? (
        <g>
          <rect x="64" y="208" width="20" height="18" rx="4" fill="#0b0d10" />
          <rect x="236" y="208" width="20" height="18" rx="4" fill="#0b0d10" />
          <g className="chestart__body">
            <rect x="62" y="132" width="196" height="84" rx="14" fill={`url(#${uid}-body)`} stroke="#c9a227" strokeWidth="2" />
            <path d="M 76 146 H 244 M 76 202 H 244" stroke="#c9a227" strokeWidth="1.4" opacity="0.6" />
            <rect x="78" y="158" width="164" height="34" rx="8" fill="#0b0d10" stroke="#c9a227" strokeWidth="1.2" />
            <circle cx="160" cy="175" r="7" fill="#c9a227" />
            <path d="M 66 194 Q 160 206 254 194" fill="none" stroke="#0b0d10" strokeWidth="3" opacity="0.55" />
          </g>
          <g className="chestart__lid">
            <rect x="54" y="100" width="212" height="38" rx="12" fill={`url(#${uid}-lid)`} stroke="#c9a227" strokeWidth="2" />
            <rect x="70" y="108" width="180" height="22" rx="6" fill="#c9a227" opacity="0.5" />
            <path d="M 58 118 H 262" stroke="#f2efe9" strokeWidth="1" opacity="0.18" />
            <rect x="148" y="128" width="24" height="10" rx="4" fill="#c9a227" />
          </g>
          <circle cx="260" cy="64" r="12" fill="#f2efe9" opacity="0.18" />
          <circle cx="260" cy="64" r="5" fill="#f2efe9" opacity="0.6" />
        </g>
      ) : null}

      {chestId === "alltag" ? (
        <g>
          <g className="chestart__body">
            <rect x="48" y="134" width="224" height="86" rx="10" fill={`url(#${uid}-body)`} stroke="#c9a227" strokeWidth="2" />
            <path d="M 62 150 V 204 M 258 150 V 204" stroke="#c9a227" strokeWidth="2" opacity="0.7" />
            <rect x="132" y="150" width="56" height="40" rx="6" fill="#c9a227" opacity="0.9" />
            <rect x="138" y="156" width="44" height="28" rx="4" fill="#0b0d10" />
            <text x="160" y="176" textAnchor="middle" fontSize="14" fill="#f2efe9" fontFamily="serif">
              HB
            </text>
            <path d="M 48 186 H 272" stroke="#0b0d10" strokeWidth="2" opacity="0.5" />
          </g>
          <g className="chestart__lid">
            <rect x="42" y="104" width="236" height="36" rx="9" fill={`url(#${uid}-lid)`} stroke="#c9a227" strokeWidth="2" />
            <path d="M 58 120 H 262" stroke="#c9a227" strokeWidth="2" opacity="0.5" />
            <rect x="146" y="128" width="28" height="10" rx="4" fill="#c9a227" />
          </g>
        </g>
      ) : null}

      {(chestId === "feierabend" || chestId === "festtag") ? (
        <g>
          {chestId === "feierabend" ? (
            <path d="M 136 92 Q 160 66 184 92" fill="none" stroke="#c9a227" strokeWidth="7" strokeLinecap="round" />
          ) : (
            <g className="chestart__crest" aria-hidden>
              <path d="M 160 62 L 180 82 L 160 102 L 140 82 Z" fill="url(#ca-festtag-lid)" stroke="#f2efe9" strokeWidth="1.2" opacity="0.85" />
              <circle cx="160" cy="82" r="5" fill="#f2efe9" opacity="0.8" />
            </g>
          )}
          <g className="chestart__body">
            <rect x={chestId === "festtag" ? 44 : 56} y="136" width={chestId === "festtag" ? 232 : 208} height="84" rx="10" fill={`url(#${uid}-body)`} stroke={chestId === "festtag" ? "#c9a227" : "#c9a227"} strokeWidth={chestId === "festtag" ? 3 : 2} />
            <rect x={chestId === "festtag" ? 58 : 68} y="148" width="16" height="60" rx="3" fill="#c9a227" opacity="0.55" />
            <rect x={chestId === "festtag" ? 246 : 236} y="148" width="16" height="60" rx="3" fill="#c9a227" opacity="0.55" />
            <rect x="146" y="158" width="28" height="34" rx="5" fill={chestId === "festtag" ? "#c9a227" : "#c9a227"} />
            <circle cx="160" cy="174" r="5" fill="#0b0d10" />
            <path d="M 56 206 H 264" stroke="#0b0d10" strokeWidth="2" opacity="0.6" />
          </g>
          <g className="chestart__lid">
            <rect x={chestId === "festtag" ? 38 : 50} y="100" width={chestId === "festtag" ? 244 : 220} height="40" rx="12" fill={`url(#${uid}-lid)`} stroke={chestId === "festtag" ? "#c9a227" : "#c9a227"} strokeWidth={chestId === "festtag" ? 3 : 2} />
            <path d="M 56 118 H 264" stroke="#f2efe9" strokeWidth="1.4" opacity={chestId === "festtag" ? 0.4 : 0.22} />
            {chestId === "festtag" ? (
              <path d="M 160 102 V 138" stroke="#f2efe9" strokeWidth="2" opacity="0.35" />
            ) : null}
          </g>
        </g>
      ) : null}

      {chestId === "gold" ? (
        <g>
          <g className="chestart__body">
            <path d="M 40 138 L 280 138 L 272 220 Q 270 226 262 226 L 58 226 Q 50 226 48 220 Z" fill={`url(#${uid}-body)`} stroke="#f2efe9" strokeWidth="2.5" />
            <path d="M 46 150 H 274" stroke="#f2efe9" strokeWidth="2" opacity="0.55" />
            <path d="M 52 162 L 268 162 L 262 208 L 58 208 Z" fill="none" stroke="#f2efe9" strokeWidth="1.2" opacity="0.3" />
            <path d="M 66 142 L 80 222 M 254 142 L 240 222" stroke="#c9a227" strokeWidth="5" opacity="0.55" />
            <rect x="140" y="158" width="40" height="44" rx="6" fill="#f2efe9" stroke="#c9a227" strokeWidth="2" />
            <path d="M 160 166 L 170 180 L 160 194 L 150 180 Z" fill="#c9a227" />
            <path d="M 84 170 Q 120 158 150 168" fill="none" stroke="#f2efe9" strokeWidth="3" opacity="0.4" />
          </g>
          <g className="chestart__lid">
            <path d="M 34 100 Q 40 82 60 82 L 260 82 Q 280 82 286 100 L 292 136 L 28 136 Z" fill={`url(#${uid}-lid)`} stroke="#f2efe9" strokeWidth="2.5" />
            <path d="M 54 94 Q 160 76 266 94" fill="none" stroke="#f2efe9" strokeWidth="3" opacity="0.5" />
            <path d="M 74 120 H 246" stroke="#f2efe9" strokeWidth="1.6" opacity="0.45" />
            <path d="M 160 84 L 176 100 L 160 116 L 144 100 Z" fill="#f2efe9" opacity="0.75" />
            <path d="M 30 128 H 290" stroke="#c9a227" strokeWidth="4" opacity="0.65" />
          </g>
        </g>
      ) : null}

      {chestId === "regenbogen" ? (
        <g>
          <g className="chestart__body">
            <rect x="48" y="134" width="224" height="86" rx="12" fill={`url(#${uid}-body)`} stroke="#c9a227" strokeWidth="2" />
            <path d="M 60 148 H 260" stroke="#f2efe9" strokeWidth="1.4" opacity="0.5" />
            <rect x="70" y="160" width="180" height="38" rx="8" fill="none" stroke="#f2efe9" strokeOpacity="0.22" strokeWidth="1.2" />
            <rect x="144" y="160" width="32" height="38" rx="6" fill="#f2efe9" stroke="#c9a227" strokeWidth="1.5" />
            <path d="M 50 140 L 60 214 M 270 140 L 260 214" stroke={`url(#${uid}-prism)`} strokeWidth="2.4" opacity="0.55" />
            <path d="M 54 214 H 266" stroke={`url(#${uid}-prism)`} strokeWidth="2" opacity="0.5" />
          </g>
          <g className="chestart__lid">
            <path d="M 42 104 Q 48 88 66 88 L 254 88 Q 272 88 278 104 L 284 134 L 36 134 Z" fill={`url(#${uid}-lid)`} stroke="#f2efe9" strokeWidth="2" />
            <path d="M 46 100 Q 160 84 274 100" fill="none" stroke={`url(#${uid}-prism)`} strokeWidth="2.2" opacity="0.55" />
            <path d="M 62 124 H 258" stroke="#f2efe9" strokeWidth="1.4" opacity="0.4" />
            <path d="M 160 92 L 174 106 L 160 120 L 146 106 Z" fill="#f2efe9" opacity="0.8" />
            <path d="M 36 130 L 52 104" stroke={`url(#${uid}-prism)`} strokeWidth="2.4" opacity="0.7" />
            <path d="M 284 130 L 268 104" stroke={`url(#${uid}-prism)`} strokeWidth="2.4" opacity="0.7" />
          </g>
          <g className="chestart__prismdust" aria-hidden>
            <circle cx="64" cy="76" r="2.6" fill="#c9a227" opacity="0.55" />
            <circle cx="92" cy="48" r="1.8" fill="#f2efe9" opacity="0.5" />
            <circle cx="236" cy="52" r="2.2" fill="#f2efe9" opacity="0.5" />
            <circle cx="264" cy="78" r="1.8" fill="#9aa3ad" opacity="0.5" />
            <circle cx="156" cy="40" r="1.6" fill="#9aa3ad" opacity="0.4" />
          </g>
        </g>
      ) : null}

      {chestId === "mythic" ? (
        <g>
          <defs>
            <radialGradient id={`${uid}-kern`} cx="50%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#1e252e" />
              <stop offset="55%" stopColor="#0b0d10" />
              <stop offset="100%" stopColor="#0b0d10" />
            </radialGradient>
          </defs>
          <g className="chestart__body">
            <path d="M 44 138 L 276 138 L 268 220 Q 266 226 258 226 L 62 226 Q 54 226 52 220 Z" fill={`url(#${uid}-body)`} stroke="#c9a227" strokeWidth="2.6" />
            <path d="M 52 150 H 268" stroke="#c9a227" strokeWidth="1.6" opacity="0.55" />
            <rect x="138" y="160" width="44" height="46" rx="7" fill="#0b0d10" stroke="#c9a227" strokeWidth="2.2" />
            <path d="M 160 168 L 172 183 L 160 198 L 148 183 Z" fill="none" stroke="#c9a227" strokeWidth="2" />
            <circle cx="160" cy="183" r="4" fill="#f2efe9" opacity="0.75" />
            <path d="M 60 144 L 72 222 M 260 144 L 248 222" stroke="#c9a227" strokeWidth="2" opacity="0.35" />
          </g>
          <g className="chestart__lid">
            <path d="M 36 100 Q 42 84 62 84 L 258 84 Q 278 84 284 100 L 292 136 L 28 136 Z" fill={`url(#${uid}-lid)`} stroke="#c9a227" strokeWidth="2.6" />
            <path d="M 50 98 Q 160 82 270 98" fill="none" stroke="#c9a227" strokeWidth="1.6" opacity="0.6" />
            <path d="M 30 130 H 290" stroke="#c9a227" strokeWidth="3" opacity="0.85" />
            <path d="M 160 86 L 184 108 L 160 130 L 136 108 Z" fill="#0b0d10" stroke="#f2efe9" strokeWidth="1.8" opacity="0.9" />
            <circle cx="160" cy="108" r="5" fill="#c9a227" />
          </g>
          <g className="chestart__dust" aria-hidden>
            <circle cx="84" cy="54" r="1.8" fill="#c9a227" opacity="0.45" />
            <circle cx="246" cy="66" r="1.6" fill="#f2efe9" opacity="0.35" />
          </g>
        </g>
      ) : null}

      <g className="chestart__dust" aria-hidden>
        <circle cx="70" cy="70" r="2.4" fill="#f2efe9" opacity="0.55" />
        <circle cx="104" cy="44" r="1.6" fill="#f2efe9" opacity="0.4" />
        <circle cx="242" cy="54" r="2" fill="#f2efe9" opacity="0.45" />
        <circle cx="268" cy="96" r="1.5" fill="#c9a227" opacity="0.6" />
      </g>
    </svg>
  );
}
