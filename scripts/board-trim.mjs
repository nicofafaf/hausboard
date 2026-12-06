import fs from "node:fs";

const boardPath = "lib/games/rallye/board.ts";
let source = fs.readFileSync(boardPath, "utf8");
source = source.replace("export const RALLYE_COLUMNS = 12;", "export const RALLYE_COLUMNS = 11;");
source = source.replace('  T(28, "bonus", "Bonus"),\n', "");
source = source.replace('  T(32, "tausch", "Tausch"),\n', "");
let index = 0;
source = source.replace(/T\(\d+, /g, () => `T(${index++}, `);
fs.writeFileSync(boardPath, source);

const cssPath = "app/rallye.css";
let css = fs.readFileSync(cssPath, "utf8");
css = css.replace(
  "grid-template-columns: repeat(12, minmax(0, 1fr));",
  "grid-template-columns: repeat(11, minmax(0, 1fr));",
);
css = css.replace("grid-area: 2 / 2 / 7 / 12;", "grid-area: 2 / 2 / 7 / 11;");
css = css.replace(
  "  width: clamp(34px, 2vw, 40px);\n  height: clamp(34px, 2vw, 40px);",
  "  width: clamp(34px, 2vw, 38px);\n  height: clamp(34px, 2vw, 38px);",
);
fs.writeFileSync(cssPath, css);

console.log("Kacheln:", (source.match(/T\(\d+, /g) || []).length);
