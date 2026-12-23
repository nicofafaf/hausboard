/**
 * Ruhiges Gesicht einer TV-Bühne (Welle J).
 *
 * Jedes Thema hat eine eigene Linienzeichnung im selben Stil: 160er-Raster,
 * 3 px Strich, runde Enden, keine Füllung, Farbe Messing. Dazu kommen ein
 * weicher Radial-Schein in der Mitte und eine feine Rahmenlinie. Alles rein
 * dekorativ (aria-hidden) und ohne KI-Bild oder Emoji.
 */

export type TvTopic =
  | "heute"
  | "buehne"
  | "haushalt"
  | "haus"
  | "haus3d"
  | "muell"
  | "essen"
  | "spiele"
  | "zug"
  | "kisten"
  | "chronik"
  | "budget"
  | "sonntag"
  | "koppeln"
  | "pause"
  | "uebersicht";

/** Gleiche Strichstärke und Enden für alle Symbole. */
const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function IconPaths({ topic }: { topic: TvTopic }) {
  switch (topic) {
    case "heute":
      // Sonne über dem Horizont.
      return (
        <>
          <circle cx="80" cy="80" r="24" />
          <path d="M80 30V18M80 142V130M30 80H18M142 80H130M45 45L36 36M115 45l9-9M45 115l-9 9M115 115l9 9" />
          <path d="M44 108h72" />
        </>
      );
    case "buehne":
      // Vorhang mit Bühnenboden.
      return (
        <>
          <path d="M28 28h104M34 28v86c14 0 22-12 26-34 2 14 8 22 20 22s18-8 20-22c4 22 12 34 26 34V28" />
          <path d="M34 114h92M22 132h116" />
        </>
      );
    case "haushalt":
      // Besen mit einem Funken Ordnung.
      return (
        <>
          <path d="M98 24l-30 72M58 100l-24 30M54 92l38 24M44 106l10 6M36 120l10 6" />
          <path d="M112 46l8-12M124 64h14M118 86l10 10" />
        </>
      );
    case "haus":
      // Haus mit Dach und Fenster.
      return (
        <>
          <path d="M24 78L80 28l56 50M38 68v66h84V68" />
          <path d="M68 134v-34h24v34M54 84h12v12H54z" />
        </>
      );
    case "haus3d":
      // Iso-Hauskörper mit Etagenlinie.
      return (
        <>
          <path d="M80 22l52 30v56l-52 30-52-30V52z" />
          <path d="M28 52l52 30 52-30M80 82v56" />
          <path d="M52 78v22M108 78v22" />
        </>
      );
    case "muell":
      // Tonne mit Deckel.
      return (
        <>
          <path d="M44 54h72l-6 74H50z" />
          <path d="M36 54h88M64 54V36h32v18" />
          <path d="M68 76v28M80 76v28M92 76v28" />
        </>
      );
    case "essen":
      // Teller mit Gabel und Messer.
      return (
        <>
          <circle cx="80" cy="84" r="38" />
          <circle cx="80" cy="84" r="22" />
          <path d="M26 26v28c0 7 4 11 10 11s10-4 10-11V26M36 65v69M134 26v108M126 26c0 16 3 28 8 34" />
        </>
      );
    case "spiele":
      // Spielwürfel mit Punkten.
      return (
        <>
          <rect x="38" y="38" width="84" height="84" rx="14" />
          <circle cx="60" cy="60" r="3" fill="currentColor" stroke="none" />
          <circle cx="100" cy="60" r="3" fill="currentColor" stroke="none" />
          <circle cx="80" cy="80" r="3" fill="currentColor" stroke="none" />
          <circle cx="60" cy="100" r="3" fill="currentColor" stroke="none" />
          <circle cx="100" cy="100" r="3" fill="currentColor" stroke="none" />
        </>
      );
    case "zug":
      // Karte und Pfeil: der Wochenzug verteilt.
      return (
        <>
          <rect x="28" y="46" width="66" height="86" rx="10" />
          <path d="M44 70h34M44 88h34M44 106h20" />
          <path d="M106 32l26 0M118 20l14 12-14 12M98 80h34M120 68l14 12-14 12M98 112h22M110 100l12 12-12 12" />
        </>
      );
    case "kisten":
      // Schatzkiste mit Deckel und Schloss.
      return (
        <>
          <path d="M30 72h100v52H30zM30 72c0-20 12-32 26-32h48c14 0 26 12 26 32" />
          <path d="M30 88h100M72 88h16v20H72z" />
        </>
      );
    case "chronik":
      // Aufgeschlagenes Buch für die Hauschronik.
      return (
        <>
          <path d="M80 46c-16-12-36-16-52-12v74c16-4 36 0 52 12 16-12 36-16 52-12V34c-16-4-36 0-52 12z" />
          <path d="M80 46v74M42 58c12-2 22 0 30 6M42 76c12-2 22 0 30 6M42 94c12-2 22 0 30 6M88 64c8-6 18-8 30-6M88 82c8-6 18-8 30-6M88 100c8-6 18-8 30-6" />
        </>
      );
    case "budget":
      // Münzen und Sparbalken.
      return (
        <>
          <ellipse cx="62" cy="46" rx="26" ry="12" />
          <path d="M36 46v28c0 7 12 12 26 12s26-5 26-12V46M36 60c0 7 12 12 26 12s26-5 26-12" />
          <path d="M98 116h30M98 98h22M98 80h14M84 58h38v70H84z" />
        </>
      );
    case "sonntag":
      // Ruhige Sonne mit Horizont.
      return (
        <>
          <path d="M22 108h116M40 132h80" />
          <path d="M52 108a28 28 0 0156 0" />
          <path d="M80 42v14M44 58l10 10M116 58l-10 10M26 88h12M122 88h12" />
        </>
      );
    case "koppeln":
      // Handy mit Wellen.
      return (
        <>
          <rect x="54" y="28" width="52" height="104" rx="12" />
          <path d="M72 44h16M74 118h12" />
          <path d="M36 56a28 28 0 000 44M124 56a28 28 0 010 44M24 44a46 46 0 000 68M136 44a46 46 0 010 68" />
        </>
      );
    case "pause":
      // Zwei ruhige Balken im Ring.
      return (
        <>
          <circle cx="80" cy="80" r="50" />
          <path d="M68 60v40M92 60v40" />
        </>
      );
    case "uebersicht":
    default:
      // Kompass: ruhiger Überblick über den Tag.
      return (
        <>
          <circle cx="80" cy="80" r="52" />
          <path d="M80 18v12M80 130v12M18 80h12M130 80h12" />
          <path d="M80 46l15 34-15 34-15-34z" />
          <path d="M80 80h.01" />
        </>
      );
  }
}

export default function TvFace({ topic }: { topic: TvTopic }) {
  return (
    <div className="tvface" data-topic={topic} aria-hidden="true">
      <span className="tvface__frame" />
      <svg
        className="tvface__icon"
        viewBox="0 0 160 160"
        role="presentation"
        focusable="false"
        {...STROKE}
      >
        <IconPaths topic={topic} />
      </svg>
    </div>
  );
}
