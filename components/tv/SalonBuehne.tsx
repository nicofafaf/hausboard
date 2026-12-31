/**
 * Dekorative Salon-Bühne für /tv/spiele: dunkles Holz, Stein, Messingbogen,
 * runder Tisch, Vorhangfalten und ein warmes Punktlicht. Reines eigenes SVG,
 * keine Texte, keine Fremdquelle, nur Palette (Obsidian, Messing, warmes
 * Licht, Sekundärgrau) mit Alpha. Rein dekorativ (aria-hidden).
 */
export default function SalonBuehne() {
  return (
    <svg
      className="tvs__salon"
      data-salon-buehne
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="salonLicht" cx="50%" cy="18%" r="72%">
          <stop offset="0%" stopColor="#c9a227" stopOpacity="0.34" />
          <stop offset="42%" stopColor="#c9a227" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#0b0d10" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="salonHolz" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a140d" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0b0d10" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="salonVorhang" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#2a1c12" stopOpacity="0.95" />
          <stop offset="50%" stopColor="#4a2a18" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#1a100a" stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Raum und warmes Punktlicht */}
      <rect x="0" y="0" width="1600" height="900" fill="#0b0d10" opacity="0.55" />
      <rect x="0" y="0" width="1600" height="900" fill="url(#salonLicht)" />

      {/* Holzwand mit Paneelen und Messinglinien */}
      <g stroke="#c9a227" strokeOpacity="0.22" strokeWidth="2" fill="none">
        <rect x="90" y="70" width="1420" height="640" rx="18" />
        <path d="M90 150h1420M90 640h1420" />
        <path d="M250 150v490M550 150v490M1050 150v490M1350 150v490" strokeOpacity="0.14" />
      </g>
      <g fill="#c9a227" fillOpacity="0.35">
        <circle cx="90" cy="70" r="7" />
        <circle cx="1510" cy="70" r="7" />
        <circle cx="90" cy="710" r="7" />
        <circle cx="1510" cy="710" r="7" />
      </g>

      {/* Messingbogen über der Bühne */}
      <path
        d="M180 760 C180 300 470 150 800 150 C1130 150 1420 300 1420 760"
        fill="none"
        stroke="#c9a227"
        strokeOpacity="0.5"
        strokeWidth="4"
      />
      <path
        d="M210 760 C210 320 485 182 800 182 C1115 182 1390 320 1390 760"
        fill="none"
        stroke="#f2efe9"
        strokeOpacity="0.22"
        strokeWidth="2"
      />

      {/* Vorhangfalten links und rechts */}
      <path d="M0 0 H170 C130 220 120 520 150 900 H0 Z" fill="url(#salonVorhang)" />
      <path d="M1600 0 H1430 C1470 220 1480 520 1450 900 H1600 Z" fill="url(#salonVorhang)" />
      <g stroke="#c9a227" strokeOpacity="0.24" strokeWidth="2" fill="none">
        <path d="M60 0 C40 300 40 600 70 900" />
        <path d="M110 0 C90 300 92 600 118 900" />
        <path d="M1540 0 C1560 300 1560 600 1530 900" />
        <path d="M1490 0 C1510 300 1508 600 1482 900" />
      </g>

      {/* Steinsockel und Holzboden */}
      <rect x="0" y="742" width="1600" height="158" fill="url(#salonHolz)" />
      <path d="M0 742 H1600" stroke="#c9a227" strokeOpacity="0.4" strokeWidth="3" />
      <g stroke="#f2efe9" strokeOpacity="0.08" strokeWidth="2">
        <path d="M0 800 H1600M0 858 H1600" />
        <path d="M200 742 L140 900M600 742 L580 900M1000 742 L1020 900M1400 742 L1460 900" />
      </g>

      {/* Runder Tisch mit Messingring */}
      <ellipse cx="800" cy="822" rx="470" ry="86" fill="#141009" opacity="0.92" />
      <ellipse cx="800" cy="812" rx="452" ry="76" fill="none" stroke="#c9a227" strokeOpacity="0.45" strokeWidth="4" />
      <ellipse cx="800" cy="812" rx="360" ry="58" fill="none" stroke="#f2efe9" strokeOpacity="0.12" strokeWidth="2" />

      {/* Rad an der Wand (Messing) */}
      <g transform="translate(800 300)" opacity="0.55">
        <circle r="96" fill="none" stroke="#c9a227" strokeWidth="4" />
        <circle r="70" fill="none" stroke="#c9a227" strokeOpacity="0.5" strokeWidth="2" />
        <circle r="14" fill="#c9a227" />
        <g stroke="#c9a227" strokeWidth="2.5">
          <path d="M0 -96V-14M0 14V96M-96 0H-14M14 0H96" />
          <path d="M-68 -68L-10 -10M10 10L68 68M68 -68L10 -10M-10 10L-68 68" />
        </g>
      </g>

      {/* Kerzenlichtpunkte */}
      <g fill="#f2efe9">
        <circle cx="430" cy="210" r="5" opacity="0.7" />
        <circle cx="1170" cy="210" r="5" opacity="0.7" />
        <circle cx="500" cy="250" r="3" opacity="0.45" />
        <circle cx="1100" cy="250" r="3" opacity="0.45" />
      </g>
    </svg>
  );
}
