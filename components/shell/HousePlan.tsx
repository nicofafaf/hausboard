/**
 * Der Grundriss des Hauses als reines SVG: Fläche in #0b0d10, Wände und Möbel
 * als warme Prägung. Kein Foto, kein Bild von außen – nur Wände, Türen, Treppe
 * und die Räume mit Licht.
 */
export default function HousePlan({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 360 240"
      role="img"
      aria-label="Grundriss des Hauses"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="hb-wand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c9a227" />
          <stop offset="0.55" stopColor="#c9a227" />
          <stop offset="1" stopColor="#c9a227" />
        </linearGradient>
        <radialGradient id="hb-licht" cx="0.3" cy="0.18" r="0.85">
          <stop offset="0" stopColor="#f2efe9" stopOpacity="0.16" />
          <stop offset="0.45" stopColor="#c9a227" stopOpacity="0.08" />
          <stop offset="1" stopColor="#0b0d10" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="hb-punkt" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f2efe9" stopOpacity="0.55" />
          <stop offset="1" stopColor="#c9a227" stopOpacity="0" />
        </radialGradient>
        <pattern id="hb-schraffur" width="7" height="7" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#c9a227" strokeWidth="0.7" opacity="0.22" />
        </pattern>
      </defs>

      {/* Hausfläche: warmes Licht von oben links auf ruhiger Fläche. */}
      <path
        d="M 28 26 H 332 V 172 H 216 V 212 H 28 Z"
        fill="#0b0d10"
        stroke="none"
      />
      <path
        d="M 28 26 H 332 V 172 H 216 V 212 H 28 Z"
        fill="url(#hb-licht)"
        stroke="none"
      />

      {/* Außenwand: zwei Linien, dazwischen die Wandstärke. */}
      <path
        d="M 28 26 H 332 V 172 H 216 V 212 H 28 Z"
        fill="none"
        stroke="url(#hb-wand)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M 34 32 H 326 V 166 H 210 V 206 H 34 Z"
        fill="none"
        stroke="#c9a227"
        strokeWidth="0.8"
        strokeLinejoin="round"
        opacity="0.5"
      />

      {/* Innenwände mit Türlücken. */}
      <path
        d="M 168 26 V 94 M 168 134 V 172 M 28 120 H 84 M 126 120 H 210 M 252 120 H 332 M 252 120 V 172"
        fill="none"
        stroke="url(#hb-wand)"
        strokeWidth="2.1"
        strokeLinecap="square"
        opacity="0.92"
      />

      {/* Türen: Viertelbögen an den Lücken. */}
      <path
        d="M 168 94 A 40 40 0 0 1 208 134 M 84 120 A 42 42 0 0 1 126 162 M 210 120 A 42 42 0 0 0 252 162"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.3"
        opacity="0.7"
      />

      {/* Treppe im Flur: jede Stufe eine feine Linie. */}
      <path
        d="M 54 138 H 132 M 54 148 H 132 M 54 158 H 132 M 54 168 H 132 M 54 178 H 132"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1"
        opacity="0.55"
      />
      <path d="M 132 132 V 184" fill="none" stroke="#c9a227" strokeWidth="1.2" opacity="0.5" />

      {/* Küche: Zeile mit Spüle und Herd. */}
      <path
        d="M 268 32 H 320 V 66 H 268 Z"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.1"
        opacity="0.65"
      />
      <path d="M 266 38 H 322" fill="none" stroke="#c9a227" strokeWidth="0.7" opacity="0.45" />
      <circle cx="282" cy="50" r="6" fill="none" stroke="#c9a227" strokeWidth="1" opacity="0.7" />
      <circle cx="305" cy="45" r="3" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.6" />
      <circle cx="313" cy="45" r="3" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.6" />
      <circle cx="305" cy="56" r="3" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.6" />
      <circle cx="313" cy="56" r="3" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.6" />

      {/* Esszimmer: Tisch mit vier Stühlen. */}
      <rect
        x="62"
        y="70"
        width="66"
        height="34"
        rx="4"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.2"
        opacity="0.62"
      />
      <circle cx="78" cy="63" r="5.5" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.5" />
      <circle cx="112" cy="63" r="5.5" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.5" />
      <circle cx="78" cy="111" r="5.5" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.5" />
      <circle cx="112" cy="111" r="5.5" fill="none" stroke="#c9a227" strokeWidth="0.9" opacity="0.5" />

      {/* Wohnen: Sofa und Teppich als leise Flächen. */}
      <path
        d="M 276 128 H 320 V 162 H 276 Z"
        fill="url(#hb-schraffur)"
        stroke="#c9a227"
        strokeWidth="1"
        opacity="0.6"
      />
      <path d="M 282 132 V 158 M 314 132 V 158" stroke="#c9a227" strokeWidth="0.7" opacity="0.5" />

      {/* Terrasse: gepflasterte Fläche, klar abgesetzt. */}
      <path d="M 34 176 H 210 V 206 H 34 Z" fill="url(#hb-schraffur)" opacity="0.55" />
      <path
        d="M 34 176 H 210 V 206 H 34 Z"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1"
        opacity="0.55"
      />

      {/* Die Lampe im Flur: ein warmer Punkt, kein Neon. */}
      <circle cx="196" cy="82" r="26" fill="url(#hb-punkt)" />
      <circle cx="196" cy="82" r="7" fill="none" stroke="#c9a227" strokeWidth="1.2" opacity="0.85" />
      <circle cx="196" cy="82" r="1.6" fill="#f2efe9" opacity="0.9" />
    </svg>
  );
}
