/**
 * HausBoard Design-Tokens – die einzige Quelle für Farben, Schriftgrößen,
 * Abstände, Radien, Schatten/Licht und Bewegung.
 *
 * `app/design/tokens.css` wird daraus erzeugt:
 *   npm run design:tokens
 * Der Test `app/design/tokens.test.ts` hält beide synchron.
 */

export const designTokens = {
  colors: {
    bg: "#0b0d10",
    surface: "rgba(242, 239, 233, 0.045)",
    line: "rgba(242, 239, 233, 0.08)",
    brass: "#c9a227",
    light: "#f2efe9",
    muted: "#9aa3ad",
    success: "#c9a227",
    warning: "#c9a227",
  },
  typography: {
    tv: {
      title: 56,
      section: 44,
      content: 32,
      small: 28,
    },
    mobile: {
      title: 28,
      card: 18,
      body: 16,
      small: 14,
    },
  },
  space: {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 24,
    6: 32,
    7: 48,
  },
  radii: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
  },
  shadows: {
    1: "0 1px 0 rgba(242, 239, 233, 0.04) inset, 0 8px 20px -16px rgba(11, 13, 16, 0.9)",
    2: "0 1px 0 rgba(242, 239, 233, 0.05) inset, 0 20px 48px -28px rgba(11, 13, 16, 1)",
    focus: "0 0 0 4px var(--ds-color-bg), 0 0 18px 4px rgba(201, 162, 39, 0.35)",
  },
  light: {
    wash: "rgba(201, 162, 39, 0.14)",
    line: "rgba(201, 162, 39, 0.5)",
    hairline: "rgba(242, 239, 233, 0.12)",
    edge: "rgba(242, 239, 233, 0.06)",
    successWash: "rgba(201, 162, 39, 0.14)",
    warningWash: "rgba(201, 162, 39, 0.14)",
  },
  motion: {
    durations: {
      focus: 120,
      press: 90,
      card: 240,
      section: 380,
      stage: 380,
      number: 500,
    },
    easing: {
      standard: "cubic-bezier(0.4, 0, 0.2, 1)",
      out: "cubic-bezier(0.22, 1, 0.36, 1)",
    },
  },
} as const;

export type DesignTokens = typeof designTokens;
export type TokenColor = keyof DesignTokens["colors"];
export type TokenSpace = keyof DesignTokens["space"];
export type TokenRadius = keyof DesignTokens["radii"];
export type TokenMotion = keyof DesignTokens["motion"]["durations"];

const px = (value: number) => `${value}px`;
const ms = (value: number) => `${value}ms`;

/** Erzeugt die CSS-Variablen aus denselben Werten wie die TS-Tokens. */
export function tokensToCss(): string {
  const t = designTokens;
  const lines: string[] = [];

  lines.push("/* Erzeugt aus app/design/tokens.ts mit `npm run design:tokens`. Nicht von Hand ändern. */");
  lines.push(":root {");
  lines.push("  /* Farben */");
  for (const [name, value] of Object.entries(t.colors)) {
    lines.push(`  --ds-color-${name}: ${value};`);
  }
  lines.push("");
  lines.push("  /* Schriftgrößen */");
  for (const [name, value] of Object.entries(t.typography.tv)) {
    lines.push(`  --ds-type-tv-${name}: ${px(value)};`);
  }
  for (const [name, value] of Object.entries(t.typography.mobile)) {
    lines.push(`  --ds-type-mobile-${name}: ${px(value)};`);
  }
  lines.push("");
  lines.push("  /* Abstände */");
  for (const [name, value] of Object.entries(t.space)) {
    lines.push(`  --ds-space-${name}: ${px(value)};`);
  }
  lines.push("");
  lines.push("  /* Radien */");
  for (const [name, value] of Object.entries(t.radii)) {
    lines.push(`  --ds-radius-${name}: ${px(value)};`);
  }
  lines.push("");
  lines.push("  /* Schatten und Licht */");
  for (const [name, value] of Object.entries(t.shadows)) {
    lines.push(`  --ds-shadow-${name}: ${value};`);
  }
  for (const [name, value] of Object.entries(t.light)) {
    lines.push(`  --ds-light-${name}: ${value};`);
  }
  lines.push("");
  lines.push("  /* Bewegung */");
  for (const [name, value] of Object.entries(t.motion.durations)) {
    lines.push(`  --ds-dur-${name}: ${ms(value)};`);
  }
  for (const [name, value] of Object.entries(t.motion.easing)) {
    lines.push(`  --ds-ease-${name}: ${value};`);
  }
  lines.push("");
  lines.push("  /* Kompatible Altnamen – zeigen auf dieselben Tokens. */");
  lines.push("  --ds-bg: var(--ds-color-bg);");
  lines.push("  --ds-surface: var(--ds-color-surface);");
  lines.push("  --ds-line: var(--ds-color-line);");
  lines.push("  --ds-brass: var(--ds-color-brass);");
  lines.push("  --ds-light: var(--ds-color-light);");
  lines.push("  --ds-muted: var(--ds-color-muted);");
  lines.push("  --ds-success: var(--ds-color-success);");
  lines.push("  --ds-warning: var(--ds-color-warning);");
  lines.push("  --ds-brass-wash: var(--ds-light-wash);");
  lines.push("  --ds-brass-line: var(--ds-light-line);");
  lines.push("  --ds-hairline: var(--ds-light-hairline);");
  lines.push("  --ds-edge: var(--ds-light-edge);");
  lines.push("  --ds-dur-fast: var(--ds-dur-focus);");
  lines.push("  --ds-dur-mid: var(--ds-dur-card);");
  lines.push("  --ds-dur-slow: var(--ds-dur-section);");
  lines.push("  --ds-ease: var(--ds-ease-standard);");
  lines.push("  --bg: var(--ds-color-bg);");
  lines.push("  --surface: var(--ds-color-surface);");
  lines.push("  --surface-2: var(--ds-color-surface);");
  lines.push("  --line: var(--ds-color-line);");
  lines.push("  --text: var(--ds-color-light);");
  lines.push("  --muted: var(--ds-color-muted);");
  lines.push("  --accent: var(--ds-color-brass);");
  lines.push("  --success: var(--ds-color-success);");
  lines.push("  --warning: var(--ds-color-warning);");
  lines.push("  --edge: var(--ds-light-edge);");
  lines.push("}");
  lines.push("");
  return lines.join("\n");
}

/** Alle Token-Namen für die Styleguide-Übersicht. */
export const tokenCssNames = {
  colors: Object.fromEntries(
    Object.keys(designTokens.colors).map((name) => [name, `--ds-color-${name}`]),
  ) as Record<TokenColor, string>,
  motion: Object.fromEntries(
    Object.keys(designTokens.motion.durations).map((name) => [name, `--ds-dur-${name}`]),
  ) as Record<TokenMotion, string>,
};
