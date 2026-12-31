import {
  FIGUR_NACH_ID,
  figurLabel,
  type FigurId,
  type FigurZustand,
} from "@/lib/game/figuren";
import type { CSSProperties } from "react";

/**
 * Die sechs Salon-Figuren als eigene SVG-Illustrationen.
 *
 * Gleiche Bauweise, klare Silhouette, zwei ruhige Augen, Messingakzent.
 * Fünf Zustände über `data-figur-zustand` (IDLE, AKTIV_BEREIT, AKTION,
 * SIEG_FREUDE, TREFFER_PECH); die Bewegung selbst steht in `juice.css` und
 * ist bei prefers-reduced-motion aus. Kein WebGL nötig, kein Fremdasset.
 */
export default function Figur({
  figur,
  zustand = "IDLE",
  groesse,
  className,
}: {
  figur: FigurId;
  zustand?: FigurZustand;
  /** Feste Breite in px; ohne Angabe füllt die Figur ihren Platz per CSS. */
  groesse?: number;
  className?: string;
}) {
  const definition = FIGUR_NACH_ID[figur];
  const style = {
    ...(groesse ? { width: groesse, height: Math.round((groesse * 4) / 3) } : {}),
    "--jfig-atem": `${definition.atemMs}ms`,
    "--jfig-verzug": `${definition.versatzMs}ms`,
  } as CSSProperties;

  return (
    <svg
      className={className ? `jfig jfig--${figur} ${className}` : `jfig jfig--${figur}`}
      data-figur={figur}
      data-figur-zustand={zustand}
      viewBox="0 0 120 160"
      role="img"
      aria-label={figurLabel(figur, zustand)}
      style={style}
      focusable="false"
    >
      <ellipse className="jfig__glanz" cx="60" cy="86" rx="50" ry="62" />
      <g className="jfig__koerper">
        <ellipse className="jfig__schatten" cx="60" cy="149" rx="34" ry="6" />

        {figur === "wettmeister" ? (
          <>
            <rect className="jfig__dunkel" x="44" y="112" width="12" height="34" rx="4" />
            <rect className="jfig__dunkel" x="64" y="112" width="12" height="34" rx="4" />
            <ellipse className="jfig__dunkel" cx="49" cy="146" rx="10" ry="4" />
            <ellipse className="jfig__dunkel" cx="71" cy="146" rx="10" ry="4" />
            <path className="jfig__stoff" d="M32 60 Q60 44 88 60 L84 116 Q60 124 36 116 Z" />
            <path className="jfig__kante" d="M60 52v68M42 70l18 6 18-6" />
            <circle className="jfig__messing" cx="48" cy="86" r="3" />
            <circle className="jfig__messing" cx="48" cy="100" r="3" />
            <circle className="jfig__messing" cx="48" cy="114" r="3" />
            <path className="jfig__haut" d="M30 66 L20 92 L32 98 L40 74 Z" />
            <path className="jfig__haut" d="M90 66 L98 88 L88 96 L80 74 Z" />
            <circle className="jfig__ring" cx="96" cy="102" r="19" />
            <circle className="jfig__ring-innen" cx="96" cy="102" r="5" />
            <path className="jfig__speichen" d="M96 83v38M77 102h38M82.5 88.5l27 27M109.5 88.5l-27 27" />
            <g className="jfig__kopf">
              <circle className="jfig__haut" cx="60" cy="38" r="15" />
              <path className="jfig__dunkel" d="M43 34 Q60 16 77 34 Q68 28 60 29 Q52 28 43 34 Z" />
              <g className="jfig__augen">
                <circle className="jfig__auge" cx="54" cy="39" r="2.2" />
                <circle className="jfig__auge" cx="66" cy="39" r="2.2" />
              </g>
              <path className="jfig__mund" d="M55 46 Q60 49 65 46" />
              <circle className="jfig__messing" cx="60" cy="56" r="4.5" />
            </g>
          </>
        ) : null}

        {figur === "kleine-flamme" ? (
          <>
            <ellipse className="jfig__messing" cx="60" cy="142" rx="26" ry="7" />
            <rect className="jfig__messing" x="55" y="118" width="10" height="24" rx="3" />
            <ellipse className="jfig__messing" cx="60" cy="118" rx="18" ry="5" />
            <rect className="jfig__dunkel" x="57" y="98" width="6" height="20" rx="3" />
            <path className="jfig__flamme" d="M60 30 C80 54 84 78 73 94 C66 104 54 104 47 94 C36 78 40 54 60 30 Z" />
            <path className="jfig__flamme-kern" d="M60 54 C69 68 71 82 65 92 C62 97 58 97 55 92 C49 82 51 68 60 54 Z" />
            <g className="jfig__kopf">
              <g className="jfig__augen">
                <circle className="jfig__auge" cx="54" cy="82" r="2.4" />
                <circle className="jfig__auge" cx="66" cy="82" r="2.4" />
              </g>
              <path className="jfig__mund" d="M56 88 Q60 91 64 88" />
            </g>
          </>
        ) : null}

        {figur === "talerhueter" ? (
          <>
            <ellipse className="jfig__dunkel" cx="48" cy="146" rx="11" ry="4" />
            <ellipse className="jfig__dunkel" cx="72" cy="146" rx="11" ry="4" />
            <path className="jfig__stoff" d="M26 104 Q28 66 60 64 Q92 66 94 104 Q92 140 60 142 Q28 140 26 104 Z" />
            <path className="jfig__kante" d="M34 112 Q60 124 86 112" />
            <circle className="jfig__messing" cx="60" cy="100" r="5" />
            <path className="jfig__haut" d="M30 96 L16 86 L20 76 L36 86 Z" />
            <path className="jfig__haut" d="M90 96 L104 86 L100 76 L84 86 Z" />
            <path className="jfig__messing-linie" d="M16 46v40M6 56h20" />
            <path className="jfig__messing-linie" d="M2 68 Q11 82 20 68M8 56v-2M16 56v-2" />
            <path className="jfig__waagschale" d="M2 68 Q11 78 20 68" />
            <rect className="jfig__kissen" x="96" y="70" width="22" height="10" rx="4" />
            <circle className="jfig__messing" cx="101" cy="68" r="4" />
            <circle className="jfig__messing" cx="110" cy="67" r="4" />
            <circle className="jfig__messing" cx="106" cy="62" r="4" />
            <g className="jfig__kopf">
              <circle className="jfig__haut" cx="60" cy="44" r="19" />
              <path className="jfig__dunkel" d="M42 36 Q60 18 78 36 Q60 30 42 36 Z" />
              <g className="jfig__augen">
                <circle className="jfig__auge" cx="52" cy="45" r="2.4" />
                <circle className="jfig__auge" cx="68" cy="45" r="2.4" />
              </g>
              <path className="jfig__mund" d="M54 53 Q60 57 66 53" />
            </g>
          </>
        ) : null}

        {figur === "mondwaechter" ? (
          <>
            <path className="jfig__stoff-hell" d="M44 54 Q60 46 76 54 L88 144 Q60 150 32 144 Z" />
            <path className="jfig__kante" d="M60 54v92M46 80 L60 90 L74 80" />
            <rect className="jfig__messing-linie" x="90" y="44" width="4" height="102" rx="2" />
            <path className="jfig__mond" d="M100 24a16 16 0 1 0 8 27 13 13 0 0 1-8-27Z" />
            <circle className="jfig__glanzpunkt" cx="100" cy="38" r="17" />
            <g className="jfig__kopf">
              <path className="jfig__dunkel" d="M46 46 Q60 26 74 46 L72 54 Q60 48 48 54 Z" />
              <circle className="jfig__haut" cx="60" cy="42" r="11" />
              <g className="jfig__augen">
                <circle className="jfig__auge" cx="56" cy="42" r="1.9" />
                <circle className="jfig__auge" cx="64" cy="42" r="1.9" />
              </g>
            </g>
          </>
        ) : null}

        {figur === "schluesselwart" ? (
          <>
            <path className="jfig__stoff-dunkel" d="M26 62 Q60 42 94 62 L92 142 L28 142 Z" />
            <path className="jfig__kante" d="M60 52v90M38 112h44" />
            <circle className="jfig__messing" cx="60" cy="112" r="6" />
            <circle className="jfig__messing" cx="60" cy="112" r="2.4" fill="var(--jf-bg, #0b0d10)" />
            <path className="jfig__haut" d="M88 78 L102 88 L96 98 L84 88 Z" />
            <rect className="jfig__laterne" x="92" y="88" width="20" height="26" rx="4" />
            <rect className="jfig__laternenlicht" x="96" y="92" width="12" height="18" rx="2" />
            <path className="jfig__dunkel" d="M92 88 L102 80 L112 88" />
            <g className="jfig__kopf">
              <circle className="jfig__dunkel" cx="60" cy="38" r="14" />
              <path className="jfig__dunkel" d="M30 34 Q60 22 90 34 Q60 42 30 34 Z" />
              <rect className="jfig__dunkel" x="46" y="14" width="28" height="16" rx="6" />
              <g className="jfig__augen">
                <circle className="jfig__auge-hell" cx="55" cy="39" r="2" />
                <circle className="jfig__auge-hell" cx="65" cy="39" r="2" />
              </g>
            </g>
          </>
        ) : null}

        {figur === "chronistin" ? (
          <>
            <path className="jfig__stoff" d="M42 74 L78 74 L94 144 Q60 150 26 144 Z" />
            <path className="jfig__kante" d="M52 82 L44 142M68 82 L76 142" />
            <rect className="jfig__stoff" x="42" y="56" width="36" height="22" rx="8" />
            <path className="jfig__haut" d="M78 72 L94 62 L98 70 L84 80 Z" />
            <path className="jfig__feder" d="M92 64 L108 40 C112 48 110 56 104 60 C100 63 96 64 92 64 Z" />
            <path className="jfig__kante" d="M92 64 L106 42" />
            <path className="jfig__haut" d="M42 72 L26 76 L26 86 L42 82 Z" />
            <path className="jfig__buch" d="M8 74 L24 70 L24 92 L8 96 Z" />
            <path className="jfig__buch" d="M24 70 L40 74 L40 96 L24 92 Z" />
            <path className="jfig__kante" d="M24 70v22" />
            <g className="jfig__kopf">
              <circle className="jfig__dunkel" cx="72" cy="30" r="8" />
              <circle className="jfig__haut" cx="60" cy="40" r="12" />
              <path className="jfig__dunkel" d="M48 36 Q60 24 72 36 Q62 32 52 38 Z" />
              <g className="jfig__augen">
                <circle className="jfig__brille" cx="55" cy="41" r="3.6" />
                <circle className="jfig__brille" cx="65" cy="41" r="3.6" />
                <path className="jfig__kante" d="M58.6 41h2.8" />
              </g>
              <path className="jfig__mund" d="M57 47h6" />
            </g>
          </>
        ) : null}
      </g>
    </svg>
  );
}
