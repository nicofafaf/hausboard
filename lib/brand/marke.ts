/**
 * HausBoard-Marke, Runde 44.
 *
 * Bildmarke: Haus + Board aus vier Linien im 24er-Raster, Strich 1,75,
 * runde Enden – dieselbe Sprache wie die 60 Symbole aus Runde 42.
 * Wortmarke: "HausBoard" als reine SVG-Pfade, kein <text>, keine Schriftdatei.
 * Alle Varianten, Icons und Startbilder entstehen aus diesen Linien.
 */
export const BRAND_COLORS = {
  bg: "#0b0d10",
  dark: "#0b0d10",
  brass: "#c9a227",
  light: "#f2efe9",
  muted: "#9aa3ad",
} as const;

export type BrandColorName = keyof typeof BRAND_COLORS | "current";

export const BRAND_MARK_VIEWBOX = "0 0 24 24";
export const BRAND_MARK_STROKE = 1.75;

/** Mindestabstand rings um die Bildmarke: halbe Markenhöhe. */
export const BRAND_MIN_CLEARANCE = 0.5;
/** Fester Abstand zwischen Bild- und Wortmarke: halbe Bildmarkenhöhe. */
export const BRAND_LOCKUP_GAP = 0.5;

/** Dach, Haus-/Board-Rahmen, zwei Board-Zeilen. */
export const BRAND_MARK_PATHS = [
  "M3.5 11.5 L12 4 L20.5 11.5",
  "M6 10.5 V20 H18 V10.5",
  "M9 14.25 H15",
  "M9 17.25 H15",
] as const;

export const BRAND_MARK_STROKES = {
  width: BRAND_MARK_STROKE,
} as const;

/** Wortmarke "HausBoard" als Pfade im 152x32-Raster (Grundlinie 25, x-Höhe 13, Versal 7,5). */
export const WORDMARK_VIEWBOX = "0 0 152 32";
export const WORDMARK_STROKE = 2.8;
export const WORDMARK_PATHS = [
  "M2.5 7.5 V25 M14 7.5 V25 M2.5 16 H14",
  "M24.5 13 A6 6 0 1 1 24.5 25 A6 6 0 1 1 24.5 13 Z M30.5 13 V25",
  "M36 13 V19.5 A5.5 5.5 0 0 0 47 19.5 M47 13 V25",
  "M61.5 15.5 C60.5 12.8 52.5 12.5 52.5 16.8 C52.5 20.4 61.8 17.6 61.8 21.5 C61.8 25.8 54 25.6 52 22.6",
  "M68 7.5 V25 M68 7.5 H76 A4.3 4.3 0 0 1 76 16 H68 M68 16 H77 A4.5 4.5 0 0 1 77 25 H68",
  "M91 13 A6 6 0 1 1 91 25 A6 6 0 1 1 91 13 Z",
  "M108.5 13 A6 6 0 1 1 108.5 25 A6 6 0 1 1 108.5 13 Z M114.5 13 V25",
  "M120.5 13 V25 M120.5 18 A5.5 5.5 0 0 1 128.5 13",
  "M138 13 A6 6 0 1 1 138 25 A6 6 0 1 1 138 13 Z M144 7.5 V25",
] as const;

export const BRAND_FONT_NAMES = ["Inter Tight", "Inter", "Helvetica Neue", "DejaVu Sans", "Arial"] as const;

export function brandColor(name: BrandColorName, defaultColor: string = BRAND_COLORS.brass): string {
  if (name === "current") return "currentColor";
  return BRAND_COLORS[name] ?? defaultColor;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function markLines(color: string): string {
  return BRAND_MARK_PATHS.map(
    (d) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${BRAND_MARK_STROKE}" stroke-linecap="round" stroke-linejoin="round"/>`,
  ).join("");
}

function wordmarkLines(color: string): string {
  return WORDMARK_PATHS.map(
    (d) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${WORDMARK_STROKE}" stroke-linecap="round" stroke-linejoin="round"/>`,
  ).join("");
}

/** Bildmarke als SVG-Quelltext. */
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
  const scale = inner / 24;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${round}" fill="${background}"/>`
    : "";
  const a11y = title ? `role="img" aria-label="${escapeXml(title)}"` : 'aria-hidden="true"';
  const titleTag = title ? `<title>${escapeXml(title)}</title>` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" ${a11y}>`,
    titleTag,
    bg,
    `<g transform="translate(${padding} ${padding}) scale(${scale})">${markLines(color)}</g>`,
    `</svg>`,
  ].join("");
}

/** Wortmarke als reine Pfade, ohne Text-Element. */
export function wordmarkSvg({
  color = BRAND_COLORS.light,
  height = 32,
  title,
}: {
  color?: string;
  height?: number;
  title?: string;
} = {}): string {
  const width = (height * 152) / 32;
  const a11y = title ? `role="img" aria-label="${escapeXml(title)}"` : 'aria-hidden="true"';
  const titleTag = title ? `<title>${escapeXml(title)}</title>` : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${WORDMARK_VIEWBOX}" fill="none" ${a11y}>`,
    titleTag,
    wordmarkLines(color),
    `</svg>`,
  ].join("");
}

/** Vollständige Marke: Bildmarke links, Wortmarke rechts, fester Abstand. */
export function fullLogoSvg({
  markColor = BRAND_COLORS.brass,
  wordColor = BRAND_COLORS.light,
  background,
  width = 400,
  height = 120,
}: {
  markColor?: string;
  wordColor?: string;
  background?: string;
  width?: number;
  height?: number;
} = {}): string {
  const pad = height * 0.13;
  const mark = height - pad * 2;
  const gap = mark * BRAND_LOCKUP_GAP;
  const wordH = height * 0.44;
  const wordW = (wordH * 152) / 32;
  const total = mark + gap + wordW;
  const x = Math.max(0, (width - total) / 2);
  const y = (height - wordH) / 2;
  const bg = background
    ? `<rect width="${width}" height="${height}" rx="${Math.round(height * 0.16)}" fill="${background}"/>`
    : "";
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="HausBoard">`,
    `<title>HausBoard</title>`,
    bg,
    `<g transform="translate(${x} ${pad}) scale(${mark / 24})">${markLines(markColor)}</g>`,
    `<g transform="translate(${x + mark + gap} ${y}) scale(${wordH / 32})">${wordmarkLines(wordColor)}</g>`,
    `</svg>`,
  ].join("");
}

/** App-Symbol: dunkle Fläche, Messingzeichen, randlos für maskierbare Icons. */
export function appIconSvg({
  maskable = false,
  size = 512,
}: {
  maskable?: boolean;
  size?: number;
} = {}): string {
  const padding = Math.round(size * (maskable ? 0.22 : 0.17));
  const round = maskable ? 0 : Math.round(size * 0.22);
  return markSvg({
    size,
    color: BRAND_COLORS.brass,
    background: BRAND_COLORS.bg,
    padding,
    round,
    title: "HausBoard",
  });
}

/** Ruhiges Startbild: Messingzeichen und Wortmarke auf dunklem Grund. */
export function splashSvg({
  width,
  height,
  markSize,
}: {
  width: number;
  height: number;
  markSize: number;
}): string {
  const wordH = Math.round(markSize * 0.22);
  const wordW = (wordH * 152) / 32;
  const gap = Math.round(markSize * 0.16);
  const markY = Math.round((height - markSize - gap - wordH) / 2);
  const x = Math.round((width - markSize) / 2);
  const wx = Math.round((width - wordW) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${BRAND_COLORS.bg}"/>
  <g transform="translate(${x} ${markY}) scale(${markSize / 24})">${markLines(BRAND_COLORS.brass)}</g>
  <g transform="translate(${wx} ${markY + markSize + gap}) scale(${wordH / 32})">${wordmarkLines(BRAND_COLORS.light)}</g>
</svg>`;
}

/** Open-Graph-Bild: Vollmarke mittig, nur Pfade. */
export function ogLogoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <rect width="1200" height="630" fill="${BRAND_COLORS.bg}"/>
  <g transform="translate(262 222) scale(7.75)">${markLines(BRAND_COLORS.brass)}</g>
  <g transform="translate(500 258) scale(3.56)">${wordmarkLines(BRAND_COLORS.light)}</g>
</svg>`;
}
