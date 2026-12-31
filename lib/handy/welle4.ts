/**
 * Handy-Tokens Welle 4: zentrale Schrift- und Zielmaße für alle Handy-Seiten.
 * Am TV gelten weiter die großen Maße aus welleF.ts; diese Werte greifen nur
 * in den Handy-Breakpoints (bis 899 px) und nie am Fernseher.
 */
export const HANDY_W4 = {
  font: {
    small: 16,
    body: 16,
    label: 18,
    title: 28,
    card: 20,
  },
  touch: 44,
  nav: 72,
  gap: 8,
  pad: 16,
} as const;

export type HandyW4 = typeof HANDY_W4;
