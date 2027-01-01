/**
 * 2D-Figur aus denselben Reglerwerten wie die 3D-Bühne. Sie dient als
 * Rückfallebene ohne WebGL, bei reduzierter Bewegung und an kleinen Stellen
 * (TV-Diashow, Startseite). Kopfbreite, Kinn, Nase, Augenform, Augenabstand,
 * Mund, Brauen, Hautton, Wangen, Größe und Körperbau sind direkt sichtbar.
 */
import {
  haarfarbe,
  hautfarbenVerlauf,
  hosenfarbe,
  kleidungsfarbe,
  oberteilDef,
  schuhfarbe,
  serialisiereFigur,
  type FigurWerte,
  type PoseId,
} from "@/lib/figur";

export interface FigurSvgProps {
  figur: FigurWerte;
  pose?: PoseId;
  teamfarbe?: string | null;
  className?: string;
  label?: string;
}

const INK = "#14161a";
const LIPPEN = "#3a2620";

export default function FigurSvg({ figur, pose = "stehen", teamfarbe = null, className, label }: FigurSvgProps) {
  const { kopf, teile, koerper } = figur;
  const haut = hautfarbenVerlauf(kopf.hautton);
  const haar = haarfarbe(teile.haarfarbe);
  const kleidung = teamfarbe ?? kleidungsfarbe(teile.oberfarbe);
  const hose = hosenfarbe(teile.hose);
  const schuh = schuhfarbe(teile.schuhe);
  const oberteil = oberteilDef(teile.oberteil);
  const saum = oberteil?.saum ?? "huefte";

  const kopfBreite = 1 + 0.22 * kopf.kopfbreite;
  const augenX = 10 + 4 * kopf.augenabstand;
  const augenRx = 3.2 - 1.1 * kopf.augenform;
  const augenRy = 3.3 - 1.9 * kopf.augenform;
  const mundBreite = 6 + 3.2 * kopf.mund;
  const mundBogen = 3.5 * kopf.mund;
  const nasenRx = 2.4 + 1.2 * kopf.nase;
  const nasenRy = 3.2 + 1.1 * kopf.nase;

  const armWinkel =
    pose === "winken"
      ? { links: 0, rechts: -140 }
      : pose === "jubeln"
        ? { links: 160, rechts: -155 }
        : pose === "denken"
          ? { links: 0, rechts: 150 }
          : pose === "verlieren"
            ? { links: 8, rechts: -8 }
            : { links: 2, rechts: -2 };
  const kopfDreh = pose === "denken" ? -4 : pose === "verlieren" ? 8 : 0;
  const kopfShift = pose === "verlieren" ? 3 : pose === "jubeln" ? -1 : 0;

  const augen = (
    <>
      {[-1, 1].map((seite) => (
        <g key={`auge-${seite}`}>
          <ellipse cx={60 + seite * augenX} cy={49} rx={Math.max(1.4, augenRx)} ry={Math.max(1.2, augenRy)} fill={INK} />
          {teile.brille === "keine" ? (
            <circle cx={60 + seite * augenX + 0.9} cy={48} r={0.8} fill="#f2efe9" opacity={0.75} />
          ) : null}
          <line
            x1={60 + seite * augenX - 4.5}
            y1={41.5 - 2 * kopf.brauen}
            x2={60 + seite * augenX + 4.5}
            y2={41.5 - 2 * kopf.brauen - seite * (0.9 + 0.7 * kopf.brauen)}
            stroke={haar}
            strokeWidth={2.1}
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  );

  const haare = (() => {
    switch (teile.frisur) {
      case "glatze":
        return null;
      case "seitenscheitel":
        return (
          <g fill={haar}>
            <path d="M36 45 Q39 22 60 21 Q81 22 84 45 Q76 31 55 34 Q43 36 36 45 Z" />
            <path d="M58 24 Q78 24 84 42 Q74 30 58 28 Z" opacity={0.92} />
          </g>
        );
      case "bob":
        return (
          <g fill={haar}>
            <path d="M34 46 Q38 20 60 20 Q82 20 86 46 L86 72 Q78 74 78 62 L78 44 Q60 31 42 44 L42 62 Q42 74 34 72 Z" />
          </g>
        );
      case "lang":
        return (
          <g fill={haar}>
            <path d="M34 46 Q38 20 60 20 Q82 20 86 46 L88 108 L76 108 L78 46 Q60 31 42 46 L44 108 L32 108 Z" />
          </g>
        );
      case "dutt":
        return (
          <g fill={haar}>
            <circle cx="60" cy="18" r="9" />
            <path d="M36 46 Q39 23 60 22 Q81 23 84 46 Q75 32 60 32 Q45 32 36 46 Z" />
          </g>
        );
      case "zopf":
        return (
          <g fill={haar}>
            <path d="M36 46 Q39 22 60 21 Q81 22 84 46 Q76 32 60 32 Q44 32 36 46 Z" />
            <circle cx="82" cy="46" r="4.5" />
            <circle cx="85" cy="56" r="4.5" />
            <circle cx="86" cy="67" r="4.2" />
            <circle cx="85" cy="78" r="3.8" />
            <circle cx="84" cy="88" r="3.2" />
          </g>
        );
      case "lockig":
        return (
          <g fill={haar}>
            <path d="M36 46 Q39 24 60 23 Q81 24 84 46 Q75 34 60 34 Q45 34 36 46 Z" />
            <circle cx="42" cy="37" r="7" />
            <circle cx="53" cy="29" r="7.5" />
            <circle cx="67" cy="29" r="7.5" />
            <circle cx="78" cy="38" r="7" />
            <circle cx="35" cy="48" r="6" />
            <circle cx="85" cy="48" r="6" />
          </g>
        );
      case "wuschel":
        return (
          <g fill={haar}>
            <path d="M36 46 Q39 24 60 23 Q81 24 84 46 Q75 34 60 34 Q45 34 36 46 Z" />
            <circle cx="47" cy="30" r="7" />
            <circle cx="59" cy="25" r="8" />
            <circle cx="72" cy="31" r="7" />
            <circle cx="66" cy="22" r="5.5" />
          </g>
        );
      case "schulter":
        return (
          <g fill={haar}>
            <path d="M34 46 Q38 20 60 20 Q82 20 86 46 L88 94 Q80 98 77 88 L77 46 Q60 31 43 46 L43 88 Q40 98 32 94 Z" />
          </g>
        );
      default:
        return (
          <path
            d="M36 45 Q40 23 60 22 Q80 23 84 45 Q76 32 60 32 Q44 32 36 45 Z"
            fill={haar}
          />
        );
    }
  })();

  const brille = (() => {
    if (teile.brille === "keine") return null;
    if (teile.brille === "rund") {
      return (
        <g fill="none" stroke="#c9a227" strokeWidth="1.7">
          <circle cx={60 - augenX} cy={49} r={5.6} />
          <circle cx={60 + augenX} cy={49} r={5.6} />
          <path d={`M${60 - augenX + 5.6} 49 H${60 + augenX - 5.6}`} />
        </g>
      );
    }
    if (teile.brille === "eckig") {
      return (
        <g>
          <rect x={60 - augenX - 6.5} y={44} width={13} height={10} fill="none" stroke="#c9a227" strokeWidth="1.7" />
          <rect x={60 + augenX - 6.5} y={44} width={13} height={10} fill="none" stroke="#c9a227" strokeWidth="1.7" />
          <path d={`M${60 - augenX + 6.5} 48 H${60 + augenX - 6.5}`} stroke="#c9a227" strokeWidth="1.7" />
        </g>
      );
    }
    if (teile.brille === "sonnenbrille") {
      return (
        <g fill="#141414">
          <rect x={60 - augenX - 7} y={43.5} width={14} height={10.5} rx={2} />
          <rect x={60 + augenX - 7} y={43.5} width={14} height={10.5} rx={2} />
          <rect x={60 - 3} y={46} width={6} height={2} />
        </g>
      );
    }
    return (
      <g fill="none" stroke="#c9a227" strokeWidth="1.5">
        <path d={`M${60 - augenX - 6.5} 44 H${60 - augenX + 6.5} M${60 + augenX - 6.5} 44 H${60 + augenX + 6.5}`} />
        <path d={`M${60 - augenX - 5.5} 54 H${60 - augenX + 5.5} M${60 + augenX - 5.5} 54 H${60 + augenX + 5.5}`} />
        <path d={`M${60 - augenX + 6.5} 45 H${60 + augenX - 6.5}`} />
      </g>
    );
  })();

  const bart = (() => {
    switch (teile.bart) {
      case "schnauzer":
        return <rect x="54" y="61.5" width="12" height="3.2" rx="1.6" fill={haar} />;
      case "kinnbart":
        return <path d="M55 69 Q60 73 65 69 Q64 80 60 84 Q56 80 55 69 Z" fill={haar} />;
      case "vollbart":
        return (
          <g fill={haar}>
            <path d="M41 58 Q42 76 60 81 Q78 76 79 58 L75 62 Q74 72 60 75 Q46 72 45 62 Z" />
            <rect x="53" y="61.5" width="14" height="3.2" rx="1.6" />
          </g>
        );
      case "goatee":
        return (
          <g fill={haar}>
            <rect x="54" y="61.5" width="12" height="2.8" rx="1.4" />
            <path d="M57 72 Q60 75 63 72 Q62.5 81 60 84 Q57.5 81 57 72 Z" />
          </g>
        );
      case "backenbart":
        return (
          <g fill={haar}>
            <rect x="38" y="52" width="5" height="16" rx="2" />
            <rect x="77" y="52" width="5" height="16" rx="2" />
          </g>
        );
      case "dreitagebart":
        return (
          <path
            d="M42 60 Q43 75 60 80 Q77 75 78 60 L74 64 Q73 71 60 74 Q47 71 46 64 Z"
            fill={haar}
            opacity={0.42}
          />
        );
      default:
        return null;
    }
  })();

  const saumUnten = saum === "knien" ? 148 : saum === "waden" ? 166 : 122;
  const saumBreite = saum === "huefte" ? 42 : 50;

  return (
    <svg
      viewBox="0 0 120 200"
      className={["figur-svg", className].filter(Boolean).join(" ")}
      role={label ? "img" : "presentation"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      data-figur-svg=""
      data-figur-json={serialisiereFigur(figur)}
    >
      <ellipse cx="60" cy="193" rx="30" ry="4" fill="#000000" opacity="0.32" />
      <g
        transform={`translate(60 190) scale(${1 + 0.14 * koerper.koerperbau} ${
          1 + 0.12 * koerper.groesse
        }) translate(-60 -190)`}
      >
        {/* Beine und Schuhe */}
        <rect x="50" y="116" width="8.5" height="68" rx="3.5" fill={hose} />
        <rect x="61.5" y="116" width="8.5" height="68" rx="3.5" fill={hose} />
        <rect x="47" y="181" width="13" height="8" rx="3" fill={schuh} />
        <rect x="60" y="181" width="13" height="8" rx="3" fill={schuh} />

        {/* Untergewand bei Kleid und Mantel */}
        {saum !== "huefte" ? (
          <path
            d={`M46 116 L74 116 L${60 + saumBreite} ${saumUnten} L${60 - saumBreite} ${saumUnten} Z`}
            fill={kleidung}
          />
        ) : null}

        {/* Arme */}
        <g transform={`rotate(${armWinkel.links} 38 80)`}>
          <rect x="32.5" y="77" width="10.5" height="48" rx="5" fill={kleidung} />
          <circle cx="37.8" cy="126" r="5.4" fill={haut} />
        </g>
        <g transform={`rotate(${armWinkel.rechts} 82 80)`}>
          <rect x="77" y="77" width="10.5" height="48" rx="5" fill={kleidung} />
          <circle cx="82.2" cy="126" r="5.4" fill={haut} />
        </g>

        {/* Rumpf */}
        <path d="M42 76 Q60 68 78 76 L80 122 Q60 128 40 122 Z" fill={kleidung} />
        {teile.muster === "streifen" ? (
          <g stroke="#0b0d10" strokeWidth="3" opacity="0.38">
            <path d="M42.5 86 H77.5" />
            <path d="M41.8 98 H78.2" />
            <path d="M41 110 H79" />
          </g>
        ) : null}
        {teile.muster === "punkte" ? (
          <g fill="#0b0d10" opacity="0.4">
            {[48, 55, 69, 72].map((x, i) => (
              <circle key={x} cx={x + (i > 1 ? -1 : 1)} cy={i % 2 === 0 ? 88 : 104} r="1.7" />
            ))}
          </g>
        ) : null}
        {teile.muster === "karo" ? (
          <g stroke="#0b0d10" strokeWidth="1.8" opacity="0.36">
            <path d="M43 90 H77 M41.5 108 H78.5" />
            <path d="M52 74 V124 M68 74 V124" />
          </g>
        ) : null}

        {/* Hals */}
        <rect x="55.5" y="64" width="9" height="12" rx="3" fill={haut} />

        {/* Kopf */}
        <g
          transform={`translate(0 ${kopfShift}) rotate(${kopfDreh} 60 52) translate(60 50) scale(${kopfBreite} 1) translate(-60 -50)`}
        >
          <circle cx="35" cy="52" r="4.2" fill={haut} />
          <circle cx="85" cy="52" r="4.2" fill={haut} />
          <ellipse cx="60" cy="50" rx="24" ry="25" fill={haut} />
          <ellipse cx="60" cy="68" rx={11 + 3 * kopf.kinn} ry={7 + 1.5 * kopf.kinn} fill={haut} />
          {kopf.wangen > 0 ? (
            <g fill="#9a6f4f" opacity={0.18 * kopf.wangen}>
              <ellipse cx="45" cy="58" rx="5" ry="3.5" />
              <ellipse cx="75" cy="58" rx="5" ry="3.5" />
            </g>
          ) : null}
          {haare}
          {augen}
          <ellipse cx="60" cy="57" rx={nasenRx} ry={nasenRy} fill={haut} stroke={LIPPEN} strokeOpacity="0.35" strokeWidth="0.8" />
          <path
            d={`M${60 - mundBreite} 67 Q60 ${67 + mundBogen} ${60 + mundBreite} 67`}
            fill="none"
            stroke={LIPPEN}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          {bart}
          {brille}
        </g>
      </g>
    </svg>
  );
}
