/**
 * Rezepte, Zutaten und das Ziehen eines Wochenpacks. Reine Regeln ohne
 * Datenbank, damit Import, Tests und Oberfläche dieselben Werte sehen.
 */

export interface RecipeIngredient {
  name: string;
  amount: number | null;
  unit: string | null;
  quantityText: string | null;
  raw: string;
}

export interface RecipeRecord {
  id: string;
  box: number;
  group: string;
  name: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  normal: string;
  lowCarb: string;
  keto: string;
  hint: string;
  ingredients: RecipeIngredient[];
}

export interface ParsedRecipeCsv {
  recipes: RecipeRecord[];
  rows: number;
  duplicates: number;
  withoutIngredients: number;
  withoutTime: number;
  withoutCost: number;
}

export interface AggregatedIngredient {
  name: string;
  quantity: string | null;
  category: string;
  recipeIds: string[];
}

export const WEEK_PACK_SIZE = 7;

const UNIT_ALIASES: Record<string, string> = {
  dosen: "Dose",
  zehen: "Zehe",
  scheiben: "Scheibe",
  köpfe: "Kopf",
  stangen: "Stange",
  blätter: "Blatt",
  prisen: "Prise",
  packungen: "Packung",
  päckchen: "Päckchen",
  flaschen: "Flasche",
  gläser: "Glas",
  würfel: "Würfel",
  rollen: "Rolle",
  beutel: "Beutel",
  netze: "Netz",
  kästen: "Kasten",
  portionen: "Portion",
  tassen: "Tasse",
  kannen: "Kanne",
  zweige: "Zweig",
  stiele: "Stiel",
};

const KNOWN_UNITS = new Set([
  "g",
  "kg",
  "mg",
  "ml",
  "l",
  "el",
  "tl",
  "msp",
  "msp.",
  "dose",
  "dosen",
  "bund",
  "kopf",
  "köpfe",
  "zehe",
  "zehen",
  "stück",
  "scheibe",
  "scheiben",
  "cm",
  "prise",
  "prisen",
  "würfel",
  "glas",
  "gläser",
  "stange",
  "stangen",
  "rolle",
  "rollen",
  "blatt",
  "blätter",
  "packung",
  "packungen",
  "päckchen",
  "becher",
  "flasche",
  "flaschen",
  "messerspitze",
  "handvoll",
  "zweig",
  "zweige",
  "stiel",
  "stiele",
  "schuss",
  "spritzer",
  "tropfen",
  "portion",
  "portionen",
  "tasse",
  "tassen",
  "kanne",
  "kannen",
  "beutel",
  "netz",
  "netze",
  "kasten",
  "kästen",
]);

const UNIT_PLURALS: Record<string, string> = {
  Dose: "Dosen",
  Zehe: "Zehen",
  Scheibe: "Scheiben",
  Kopf: "Köpfe",
  Stange: "Stangen",
  Blatt: "Blätter",
  Prise: "Prisen",
  Packung: "Packungen",
  Päckchen: "Päckchen",
  Flasche: "Flaschen",
  Glas: "Gläser",
  Würfel: "Würfel",
  Rolle: "Rollen",
  Beutel: "Beutel",
  Netz: "Netze",
  Kasten: "Kästen",
  Portion: "Portionen",
  Tasse: "Tassen",
  Kanne: "Kannen",
  Zweig: "Zweige",
  Stiel: "Stiele",
  Bund: "Bund",
};

function unitText(unit: string, amount: number | null): string {
  if (amount !== null && amount > 1 && UNIT_PLURALS[unit]) return UNIT_PLURALS[unit];
  return unit;
}

const PLURAL_KEYS: Record<string, string> = {
  zwiebeln: "zwiebel",
  tomaten: "tomate",
  kartoffeln: "kartoffel",
  möhren: "möhre",
  karotten: "karotte",
  eier: "ei",
  champignons: "champignon",
  bananen: "banane",
  äpfel: "apfel",
  nüsse: "nuss",
  bohnen: "bohne",
  erbsen: "erbse",
  linsen: "linse",
  kichererbsen: "kichererbse",
  mandeln: "mandel",
  kokosraspeln: "kokosraspel",
  gewürzgurken: "gewürzgurke",
  gurken: "gurke",
  pflaumen: "pflaume",
  zwetschgen: "zwetschge",
  beeren: "beere",
  orangen: "orange",
  zitronen: "zitrone",
  limetten: "limette",
  mandarinen: "mandarine",
  feigen: "feige",
  birnen: "birne",
  pfirsiche: "pfirsich",
  kirschen: "kirsche",
  trauben: "traube",
  pilze: "pilz",
  kräuter: "kraut",
  blätter: "blatt",
  scheiben: "scheibe",
  zehen: "zehe",
};

function clean(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

function numberValue(raw: string): number | null {
  const value = raw.replace(",", ".").trim();
  if (value === "½") return 0.5;
  if (value === "¼") return 0.25;
  if (value === "¾") return 0.75;
  if (value === "⅓") return 1 / 3;
  if (value === "⅔") return 2 / 3;
  if (value.includes("/")) {
    const [top, bottom] = value.split("/").map(Number);
    if (Number.isFinite(top) && Number.isFinite(bottom) && bottom !== 0) return top / bottom;
  }
  const range = value.match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)$/);
  if (range) return (Number(range[1]) + Number(range[2])) / 2;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseTimeMinutes(value: string): number | null {
  const match = value.match(/(\d+)\s*Min/i);
  if (!match) return null;
  const minutes = Number(match[1]);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : null;
}

export function parseCostCents(value: string): number | null {
  const match = value.replace(/\s/g, "").match(/(\d+(?:[.,]\d+)?)/);
  if (!match) return null;
  const euros = Number(match[1].replace(",", "."));
  return Number.isFinite(euros) ? Math.round(euros * 100) : null;
}

/** Zutat in Name, Menge und Einheit zerlegen. */
export function parseIngredient(rawValue: string): RecipeIngredient {
  const raw = clean(rawValue);
  if (!raw) return { name: "", amount: null, unit: null, quantityText: null, raw };

  // Übliche Form: "Kichererbsen 1 Dose (400 g)" oder "Tomaten 500 g".
  const trailing = raw.match(
    /^(.*?)\s+((?:\d+(?:[.,]\d+)?|\d+\/\d+|[½¼¾⅓⅔]+|\d+\s*[-–]\s*\d+))\s*([A-Za-zÄÖÜäöüß.]+)?(?:\s*\([^)]*\))?$/,
  );
  if (trailing) {
    const name = clean(trailing[1]);
    const amount = numberValue(trailing[2]);
    const unitRaw = trailing[3] ? trailing[3].toLowerCase() : "";
    const unit = KNOWN_UNITS.has(unitRaw) ? UNIT_ALIASES[unitRaw] ?? trailing[3] : null;
    const quantityText = unit ? `${trailing[2]} ${unitText(unit, amount)}` : trailing[2];
    return { name: name || raw, amount, unit, quantityText, raw };
  }

  // Seltene Form: "1 Ei" oder "2 cm Ingwer".
  const leading = raw.match(
    /^((?:\d+(?:[.,]\d+)?|\d+\/\d+|[½¼¾⅓⅔]+|\d+\s*[-–]\s*\d+))\s*([A-Za-zÄÖÜäöüß.]+)?\s*(.*)$/,
  );
  if (leading) {
    const amount = numberValue(leading[1]);
    const unitRaw = leading[2] ? leading[2].toLowerCase() : "";
    if (KNOWN_UNITS.has(unitRaw)) {
      const unit = UNIT_ALIASES[unitRaw] ?? leading[2];
      const name = clean(leading[3]);
      return { name: name || raw, amount, unit, quantityText: `${leading[1]} ${unitText(unit, amount)}`, raw };
    }
    return {
      name: clean(`${leading[2] ?? ""} ${leading[3] ?? ""}`) || raw,
      amount,
      unit: null,
      quantityText: leading[1],
      raw,
    };
  }

  return { name: raw, amount: null, unit: null, quantityText: null, raw };
}

export function parseIngredients(value: string): RecipeIngredient[] {
  return value
    .split(",")
    .map((part) => parseIngredient(part))
    .filter((ingredient) => ingredient.name.length > 0);
}

export function parseRecipeCsv(text: string): ParsedRecipeCsv {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const seen = new Set<string>();
  const recipes: RecipeRecord[] = [];
  let rows = 0;
  let duplicates = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    if (line.startsWith("id;box;gruppe;name;")) continue;
    const parts = line.split(";");
    // Zwei Zeilen der Quelle lassen die letzte Spalte weg; der Hinweis ist dann leer.
    if (parts.length < 11) continue;
    rows += 1;
    const [id, box, group, name, time, cost, tags, ingredients, normal, lowCarb, keto, ...hintParts] = parts;
    const recipeId = clean(id);
    if (!recipeId || seen.has(recipeId)) {
      duplicates += 1;
      continue;
    }
    seen.add(recipeId);
    const parsedIngredients = parseIngredients(ingredients ?? "");
    recipes.push({
      id: recipeId,
      box: Number(box) || 0,
      group: clean(group ?? ""),
      name: clean(name ?? ""),
      timeMinutes: parseTimeMinutes(time ?? ""),
      costCents: parseCostCents(cost ?? ""),
      tags: clean(tags ?? ""),
      normal: clean(normal ?? ""),
      lowCarb: clean(lowCarb ?? ""),
      keto: clean(keto ?? ""),
      hint: clean(hintParts.join(";")),
      ingredients: parsedIngredients,
    });
  }

  return {
    recipes,
    rows,
    duplicates,
    withoutIngredients: recipes.filter((recipe) => recipe.ingredients.length === 0).length,
    withoutTime: recipes.filter((recipe) => recipe.timeMinutes === null).length,
    withoutCost: recipes.filter((recipe) => recipe.costCents === null).length,
  };
}

export function normalizeIngredientKey(name: string): string {
  const value = clean(name)
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/\s+/g, " ");
  return PLURAL_KEYS[value] ?? value;
}

const OBST = [
  "apfel", "banane", "beere", "orange", "zitrone", "limette", "mandarine", "pflaume",
  "feige", "avocado", "melone", "traube", "birne", "pfirsich", "mango", "ananas",
  "kiwi", "kirsche", "zwetschge", "erdbeere", "himbeere", "heidelbeere", "dattel",
];

const GEMUESE = [
  "tomate", "zwiebel", "knoblauch", "kartoffel", "möhre", "karotte", "paprika", "zucchini",
  "aubergine", "brokkoli", "blumenkohl", "kohlrabi", "spinat", "salat", "gurke", "lauch",
  "sellerie", "kürbis", "süßkartoffel", "champignon", "pilz", "bohne", "erbse", "linse",
  "kichererbse", "mais", "rosenkohl", "weißkohl", "rotkohl", "wirsing", "spargel",
  "radieschen", "rote bete", "endiviensalat", "rucola", "feldsalat", "kresse", "kräuter",
  "petersilie", "koriander", "dill", "schnittlauch", "basilikum", "minze", "ingwer", "chili",
];

const FLEISCH = [
  "fleisch", "hack", "hähnchen", "huhn", "pute", "rind", "schwein", "lamm", "wurst",
  "speck", "schinken", "fisch", "lachs", "thunfisch", "matjes", "garnele", "frikadelle",
  "fleischwurst", "salami", "bratwurst",
];

const MILCH = [
  "milch", "butter", "sahne", "quark", "joghurt", "käse", "frischkäse", "schmand",
  "crème fraîche", "mozzarella", "feta", "parmesan", "halloumi", "buttermilch",
  "sauerrahm", "eier", "sahne", "condensed milk",
];

function includesAny(value: string, words: string[]): boolean {
  return words.some((word) => value.includes(word));
}

/** Fünf Regale, die zur bestehenden Einkaufsliste passen. */
export function categoryForIngredient(name: string): string {
  const value = normalizeIngredientKey(name);
  if (includesAny(value, OBST)) return "Obst";
  if (includesAny(value, GEMUESE)) return "Gemüse";
  if (includesAny(value, FLEISCH)) return "Fleisch";
  if (value === "ei" || includesAny(value, MILCH)) return "Milch";
  return "Vorrat";
}

function formatAmount(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(".", ",");
}

/**
 * Gleiche Zutaten aus sieben Rezepten zusammenfassen. Gleiche Einheit wird
 * addiert; verschiedene Einheiten bleiben als lesbare Summe stehen.
 */
export function aggregateIngredients(recipes: readonly RecipeRecord[]): AggregatedIngredient[] {
  const groups = new Map<
    string,
    { name: string; amounts: Map<string, number>; texts: Set<string>; category: string; recipeIds: Set<string> }
  >();

  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      const key = normalizeIngredientKey(ingredient.name);
      if (!key) continue;
      const group =
        groups.get(key) ??
        {
          name: ingredient.name,
          amounts: new Map<string, number>(),
          texts: new Set<string>(),
          category: categoryForIngredient(ingredient.name),
          recipeIds: new Set<string>(),
        };
      group.recipeIds.add(recipe.id);
      if (ingredient.amount !== null) {
        // Kilogramm und Liter in die kleinere Einheit bringen, damit Summen stimmen.
        const unit = ingredient.unit === "kg" ? "g" : ingredient.unit === "l" ? "ml" : (ingredient.unit ?? "");
        const amount = ingredient.unit === "kg" || ingredient.unit === "l" ? ingredient.amount * 1000 : ingredient.amount;
        group.amounts.set(unit, (group.amounts.get(unit) ?? 0) + amount);
      } else if (ingredient.quantityText) {
        group.texts.add(ingredient.quantityText);
      }
      groups.set(key, group);
    }
  }

  return [...groups.values()]
    .map((group) => {
      const amounts = [...group.amounts.entries()].map(([unit, amount]) => {
        if (unit === "g" && amount >= 1000) return `${formatAmount(amount / 1000)} kg`;
        if (unit === "ml" && amount >= 1000) return `${formatAmount(amount / 1000)} l`;
        return `${formatAmount(amount)}${unit ? ` ${unit}` : ""}`;
      });
      const quantity = [...amounts, ...group.texts].filter(Boolean).join(" + ") || null;
      return {
        name: group.name,
        quantity,
        category: group.category,
        recipeIds: [...group.recipeIds],
      };
    })
    .sort((left, right) => left.category.localeCompare(right.category, "de") || left.name.localeCompare(right.name, "de"));
}

/** Sieben verschiedene Gerichte; die letzten acht Wochen bleiben außen vor. */
export function drawWeekPack(
  recipes: readonly RecipeRecord[],
  historyIds: readonly string[],
  random: () => number = Math.random,
  count = WEEK_PACK_SIZE,
): RecipeRecord[] {
  const unique = [...new Map(recipes.map((recipe) => [recipe.id, recipe])).values()];
  if (unique.length < count) throw new Error(`Zu wenige Gerichte: ${unique.length}`);
  const history = new Set(historyIds);
  const fresh = unique.filter((recipe) => !history.has(recipe.id));
  const pool = fresh.length >= count ? fresh : unique;
  const shuffled = [...pool];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled.slice(0, count);
}

export interface WeekTheme {
  base: string;
  accent: string;
}

const BASES = ["#0b0d10", "#c9a227", "#f2efe9"];
const ACCENTS = ["#8fb8a8", "#d97b5f", "#7f9cc4", "#b58ac4", "#d6b36a"];

/** Farbe je Woche: drei Grundtöne, ein wechselnder Akzent. */
export function weekTheme(weekKey: string): WeekTheme {
  let hash = 0;
  for (const char of weekKey) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return { base: BASES[hash % BASES.length], accent: ACCENTS[Math.floor(hash / 3) % ACCENTS.length] };
}

export function weekDates(startsOn: string): string[] {
  const [year, month, day] = startsOn.split("-").map(Number);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, day + index, 12));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(
      date.getUTCDate(),
    ).padStart(2, "0")}`;
  });
}
