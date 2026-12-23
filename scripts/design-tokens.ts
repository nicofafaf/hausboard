import fs from "node:fs";
import path from "node:path";
import { tokensToCss } from "../app/design/tokens";

/** Schreibt app/design/tokens.css aus app/design/tokens.ts. */
const target = path.join(process.cwd(), "app/design/tokens.css");
fs.writeFileSync(target, tokensToCss());
console.log(`design tokens geschrieben: ${path.relative(process.cwd(), target)}`);
