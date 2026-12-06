/**
 * Einmaliger Umbau: alle font-size-Literale in app/globals.css werden durch
 * vier Typo-Tokens ersetzt. Aufruf: node scripts/typo-tokens.mjs
 * Danach bleibt das Skript als Nachweis liegen; es ist idempotent, solange
 * keine Literale mehr vorhanden sind.
 */
import fs from "node:fs";

const file = "app/globals.css";
const source = fs.readFileSync(file, "utf8");
const lines = source.split("\n");

const toPx = (value) => {
  const numbers = [...value.matchAll(/(-?\d*\.?\d+)(px|rem|em)/g)].map((match) => {
    const amount = Number(match[1]);
    return match[2] === "px" ? amount : amount * 16;
  });
  return numbers.length ? Math.max(...numbers) : 0;
};

const bucketOf = (value) => {
  const px = toPx(value);
  if (px >= 34) return "display";
  if (px >= 20) return "title";
  if (px >= 15) return "value";
  return "text";
};

const rank = { text: 0, value: 1, title: 2, display: 3 };
const mapping = new Map();
let selector = "";
let removed = 0;
let inlineRemoved = 0;

const cleanSelector = (text) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/,$/, "");

const out = lines.map((line) => {
  if (line.includes("{")) selector = cleanSelector(line.split("{")[0]);

  // Regel in einer Zeile: .x { font-size: 12px; }
  if (line.includes("{") && line.includes("font-size:")) {
    const next = line.replace(/font-size:\s*([^;]+);/g, (full, value) => {
      removed += 1;
      inlineRemoved += 1;
      const bucket = bucketOf(value);
      const sel = cleanSelector(line.split("{")[0]);
      if (sel && !sel.startsWith("@")) {
        const previous = mapping.get(sel);
        if (!previous || rank[bucket] > rank[previous]) mapping.set(sel, bucket);
      }
      return "font-size: inherit;";
    });
    return next;
  }

  const match = line.match(/^(\s*)font-size:\s*([^;]+);\s*$/);
  if (!match) return line;

  removed += 1;
  const bucket = bucketOf(match[2]);
  if (selector && !selector.startsWith("@")) {
    const previous = mapping.get(selector);
    if (!previous || rank[bucket] > rank[previous]) mapping.set(selector, bucket);
  }
  return `${match[1]}font-size: inherit;`;
});

const grouped = { display: [], title: [], value: [], text: [] };
for (const [sel, bucket] of mapping) {
  if (bucket === "text") continue; // Text ist der Standard (body)
  grouped[bucket].push(sel);
}

const block = [
  "",
  "/* ------------------------------------------------------------------",
  " * Typografie: genau vier Stufen. Kein font-size-Literal mehr im File.",
  " * ------------------------------------------------------------------ */",
  ":root {",
  "  --type-display: clamp(2.6rem, 5.6vw, 4.2rem);",
  "  --type-title: clamp(1.3rem, 2.4vw, 1.9rem);",
  "  --type-value: clamp(1.05rem, 1.6vw, 1.35rem);",
  "  --type-text: clamp(0.9rem, 1.05vw, 1rem);",
  "}",
  "",
  "body {",
  "  font-size: var(--type-text);",
  "}",
  "",
  ...["display", "title", "value"].flatMap((bucket) => {
    const selectors = grouped[bucket];
    if (selectors.length === 0) return [];
    return [`${selectors.join(",\n")} {`, `  font-size: var(--type-${bucket});`, "}", ""];
  }),
  "",
].join("\n");

fs.writeFileSync(file, out.join("\n") + block);
console.log(
  JSON.stringify(
    {
      removed,
      inlineRemoved,
      selectors: mapping.size,
      display: grouped.display.length,
      title: grouped.title.length,
      value: grouped.value.length,
    },
    null,
    2,
  ),
);
