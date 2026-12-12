/**
 * Der Grundriss des Hauses als reines SVG: Fläche in #0b0d10, Prägelinie in
 * Messing. Kein Foto, kein Bild von außen – nur Wände, Türen und Treppe.
 */
export default function HousePlan({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 200"
      role="img"
      aria-label="Grundriss des Hauses"
      preserveAspectRatio="xMidYMid meet"
    >
      {/* Hausfläche: außen geschlossen, unten rechts die Terrasse. */}
      <path
        d="M 22 26 H 298 V 174 H 196 V 190 H 22 Z"
        fill="#0b0d10"
        stroke="#c9a227"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Innenwände mit Türlücken. */}
      <path
        d="M 150 26 V 96 M 150 128 V 174 M 22 112 H 96 M 128 112 H 196 M 232 112 H 298 M 232 112 V 174"
        fill="none"
        stroke="#c9a227"
        strokeWidth="1.4"
        strokeLinecap="square"
        opacity="0.85"
      />

      {/* Türen: Viertelbögen an den Lücken. */}
      <path
        d="M 150 96 A 32 32 0 0 1 182 128 M 96 112 A 32 32 0 0 1 128 144 M 196 112 A 36 36 0 0 0 232 148"
        fill="none"
        stroke="#c9a227"
        strokeWidth="0.9"
        opacity="0.55"
      />

      {/* Treppe im Flur. */}
      <path
        d="M 60 132 H 132 M 60 142 H 132 M 60 152 H 132 M 60 162 H 132"
        fill="none"
        stroke="#c9a227"
        strokeWidth="0.8"
        opacity="0.45"
      />

      {/* Küchenzeile und Tisch als feine Prägung. */}
      <path
        d="M 240 30 H 288 V 56 M 240 30 V 56 M 258 30 V 56 M 276 30 V 56"
        fill="none"
        stroke="#c9a227"
        strokeWidth="0.8"
        opacity="0.4"
      />
      <circle cx="86" cy="66" r="18" fill="none" stroke="#c9a227" strokeWidth="0.8" opacity="0.4" />
      <circle cx="86" cy="66" r="3" fill="#c9a227" opacity="0.35" />
    </svg>
  );
}
