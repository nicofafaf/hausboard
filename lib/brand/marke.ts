/**
 * HausBoard-Zeichen, von Hand gezeichnet (Runde 27, Welle V).
 *
 * Ein Ring aus Messing = Taler und Zuhause-Rahmen. Darin ein Haus mit Dach,
 * Wänden und einem klaren H – für HausBoard. Keine Fremdquelle, kein Bild.
 * Alle Varianten entstehen aus denselben wenigen Linien.
 */
export const BRAND_COLORS = {
  bg: "#0b0d10",
  dark: "#0b0d10",
  brass: "#c9a227",
  light: "#f2efe9",
  muted: "#9aa3ad",
} as const;

export type BrandColorName = keyof typeof BRAND_COLORS | "current";

export const BRAND_MARK_VIEWBOX = "0 0 512 512";

/** Strichstärken des Zeichens im 512er Raster. */
export const BRAND_MARK_STROKES = {
  ring: 34,
  roof: 40,
  house: 40,
  h: 32,
} as const;

/** Die Linien des Zeichens: Dach, Haus, H. Der Ring ist ein Kreis. */
export const BRAND_MARK_PATHS = [
  "M112 252 L256 128 L400 252",
  "M158 236 V384 H354 V236",
  "M224 384 V300 M288 384 V300 M224 342 H288",
] as const;

export const BRAND_FONT_STACK =
  "'Inter Tight', 'Inter', 'Helvetica Neue', 'DejaVu Sans', Arial, sans-serif";

export function brandColor(name: BrandColorName, defaultColor: string = BRAND_COLORS.brass): string {
  if (name === "current") return "currentColor";
  return BRAND_COLORS[name] ?? defaultColor;
}

/** Das nackte Zeichen als SVG-Quelltext (für Dateien, Icons und Prüfungen). */
export function markSvg({
  color = BRAND_COLORS.brass,
  size = 512,
  background,
  padding = 0,
  round = 0,
  title,
}: {
  color?: string;
  size?: number;
  background?: string;
  padding?: number;
  round?: number;
  title?: string;
} = {}): string {
  const inner = Math.max(0, size - padding * 2);
  const scale = inner / 512;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${round}" fill="${background}"/>`
    : "";
  const a11y = title
    ? `<title>${escapeXml(title)}</title>`
    : "";
  const ring = `<circle cx="256" cy="256" r="190" fill="none" stroke="${color}" stroke-width="${BRAND_MARK_STROKES.ring}"/>`;
  const lines = [
    `<path d="M112 252 L256 128 L400 252" fill="none" stroke="${color}" stroke-width="${BRAND_MARK_STROKES.roof}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M158 236 V384 H354 V236" fill="none" stroke="${color}" stroke-width="${BRAND_MARK_STROKES.house}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M224 384 V300 M288 384 V300 M224 342 H288" fill="none" stroke="${color}" stroke-width="${BRAND_MARK_STROKES.h}" stroke-linecap="round"/>`,
  ].join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" role="img"${title ? ` aria-label="${escapeXml(title)}"` : ""}>`,
    a11y,
    bg,
    `<g transform="translate(${padding} ${padding}) scale(${scale})">${ring}${lines}</g>`,
    `</svg>`,
  ].join("");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Vollmarke: Zeichen links, Wortmarke rechts, auf transparentem Grund. */
export function fullLogoSvg({
  markColor = BRAND_COLORS.brass,
  wordColor = BRAND_COLORS.light,
  background,
}: {
  markColor?: string;
  wordColor?: string;
  background?: string;
} = {}): string {
  const bg = background
    ? `<rect width="900" height="240" rx="40" fill="${background}"/>`
    : "";
  const mark = `<g transform="translate(28 28) scale(${184 / 512})">
    <circle cx="256" cy="256" r="190" fill="none" stroke="${markColor}" stroke-width="${BRAND_MARK_STROKES.ring}"/>
    <path d="M112 252 L256 128 L400 252" fill="none" stroke="${markColor}" stroke-width="${BRAND_MARK_STROKES.roof}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M158 236 V384 H354 V236" fill="none" stroke="${markColor}" stroke-width="${BRAND_MARK_STROKES.house}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M224 384 V300 M288 384 V300 M224 342 H288" fill="none" stroke="${markColor}" stroke-width="${BRAND_MARK_STROKES.h}" stroke-linecap="round"/>
  </g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="240" viewBox="0 0 900 240" fill="none" role="img" aria-label="HausBoard">
  <title>HausBoard</title>
  ${bg}
  ${mark}
  <text x="236" y="144" font-family="${BRAND_FONT_STACK}" font-size="84" font-weight="700" letter-spacing="-1" fill="${wordColor}">HausBoard</text>
  <line x1="240" y1="170" x2="830" y2="170" stroke="${markColor}" stroke-opacity="0.55" stroke-width="3"/>
  <text x="242" y="202" font-family="${BRAND_FONT_STACK}" font-size="22" font-weight="600" letter-spacing="3" fill="${BRAND_COLORS.muted}">HAUS · AUFGABEN · TALER</text>
</svg>`;
}

/** App-Symbol: dunkle Fläche mit Messingzeichen, randlos für maskierbare Icons. */
export function appIconSvg({
  maskable = false,
  size = 512,
}: {
  maskable?: boolean;
  size?: number;
} = {}): string {
  const padding = maskable ? 108 : 46;
  const round = maskable ? 0 : 112;
  return markSvg({
    size,
    color: BRAND_COLORS.brass,
    background: BRAND_COLORS.bg,
    padding,
    round,
    title: "HausBoard",
  });
}

/** Ruhiges Startbild: Messingzeichen auf dunklem Grund, viel Luft. */
export function splashSvg({
  width,
  height,
  markSize,
}: {
  width: number;
  height: number;
  markSize: number;
}): string {
  const x = Math.round((width - markSize) / 2);
  const y = Math.round((height - markSize) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${BRAND_COLORS.bg}"/>
  <circle cx="${width / 2}" cy="${height / 2}" r="${Math.round(markSize * 0.82)}" fill="${BRAND_COLORS.brass}" fill-opacity="0.06"/>
  <g transform="translate(${x} ${y}) scale(${markSize / 512})">
    <circle cx="256" cy="256" r="190" fill="none" stroke="${BRAND_COLORS.brass}" stroke-width="${BRAND_MARK_STROKES.ring}"/>
    <path d="M112 252 L256 128 L400 252" fill="none" stroke="${BRAND_COLORS.brass}" stroke-width="${BRAND_MARK_STROKES.roof}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M158 236 V384 H354 V236" fill="none" stroke="${BRAND_COLORS.brass}" stroke-width="${BRAND_MARK_STROKES.house}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M224 384 V300 M288 384 V300 M224 342 H288" fill="none" stroke="${BRAND_COLORS.brass}" stroke-width="${BRAND_MARK_STROKES.h}" stroke-linecap="round"/>
  </g>
</svg>`;
}

/** Open-Graph-Vorschaubild 1200×630 im HausBoard-Look. */
export function ogLogoSvg(): string {
  const mark = markSvg({ size: 280, color: BRAND_COLORS.brass });
  const inner = mark.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${BRAND_COLORS.bg}"/>
  <circle cx="330" cy="315" r="245" fill="${BRAND_COLORS.brass}" fill-opacity="0.07"/>
  <circle cx="330" cy="315" r="245" fill="none" stroke="${BRAND_COLORS.brass}" stroke-opacity="0.35" stroke-width="2"/>
  <g transform="translate(190 175)">${inner}</g>
  <text x="540" y="282" font-family="${BRAND_FONT_STACK}" font-size="92" font-weight="700" letter-spacing="-2" fill="${BRAND_COLORS.light}">HausBoard</text>
  <line x1="544" y1="318" x2="1110" y2="318" stroke="${BRAND_COLORS.brass}" stroke-opacity="0.6" stroke-width="4"/>
  <text x="546" y="380" font-family="${BRAND_FONT_STACK}" font-size="30" font-weight="500" fill="${BRAND_COLORS.muted}">Aufgaben, Taler und Woche</text>
  <text x="546" y="424" font-family="${BRAND_FONT_STACK}" font-size="30" font-weight="500" fill="${BRAND_COLORS.muted}">ruhig an einem Ort.</text>
  <text x="546" y="520" font-family="${BRAND_FONT_STACK}" font-size="22" font-weight="600" letter-spacing="4" fill="${BRAND_COLORS.brass}">FÜR EUER ZUHAUSE</text>
</svg>`;
}
