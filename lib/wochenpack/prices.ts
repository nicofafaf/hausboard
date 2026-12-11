import { normalizeIngredientKey, type RecipeIngredient, type RecipeRecord } from "./recipes";

/**
 * Preis-Schätzwerte je Zutat, Stand Dezember 2026.
 *
 * Quelle: eigene Richtwerte aus deutschen Supermarkt-Einkäufen (Discounter und
 * Vollsortimenter, Durchschnitt). Das sind keine amtlichen Preise und keine
 * Angebotsdaten. Die App kennzeichnet jede Summe deshalb als „geschätzt“.
 *
 * Einheit des Preises:
 * - kg: Cent je Kilogramm
 * - l: Cent je Liter
 * - piece: Cent je Stück (Dose, Bund, Zehe, Ei …)
 */
export type PriceUnit = "kg" | "l" | "piece";

export interface IngredientPrice {
  cents: number;
  unit: PriceUnit;
}

export const INGREDIENT_PRICES: Record<string, IngredientPrice> = {
  // Fleisch und Fisch
  hackfleisch: { cents: 900, unit: "kg" },
  rinderhack: { cents: 1100, unit: "kg" },
  schweinehack: { cents: 800, unit: "kg" },
  hähnchenbrustfilet: { cents: 1100, unit: "kg" },
  hähnchenbrust: { cents: 1100, unit: "kg" },
  hähnchenschenkel: { cents: 600, unit: "kg" },
  hähnchen: { cents: 800, unit: "kg" },
  pute: { cents: 900, unit: "kg" },
  rind: { cents: 1400, unit: "kg" },
  schwein: { cents: 800, unit: "kg" },
  lamm: { cents: 1600, unit: "kg" },
  lachsfilet: { cents: 2200, unit: "kg" },
  lachs: { cents: 2200, unit: "kg" },
  fischfilet: { cents: 1500, unit: "kg" },
  thunfisch: { cents: 1200, unit: "kg" },
  speck: { cents: 1000, unit: "kg" },
  schinken: { cents: 1200, unit: "kg" },
  salami: { cents: 1200, unit: "kg" },
  bratwurst: { cents: 900, unit: "kg" },
  wurst: { cents: 900, unit: "kg" },
  garnele: { cents: 2500, unit: "kg" },

  // Gemüse und Obst
  kartoffel: { cents: 200, unit: "kg" },
  zwiebel: { cents: 180, unit: "kg" },
  knoblauch: { cents: 800, unit: "kg" },
  möhre: { cents: 150, unit: "kg" },
  karotte: { cents: 150, unit: "kg" },
  tomate: { cents: 300, unit: "kg" },
  paprika: { cents: 400, unit: "kg" },
  zucchini: { cents: 300, unit: "kg" },
  aubergine: { cents: 400, unit: "kg" },
  brokkoli: { cents: 350, unit: "kg" },
  blumenkohl: { cents: 300, unit: "kg" },
  kohlrabi: { cents: 250, unit: "kg" },
  spinat: { cents: 400, unit: "kg" },
  salat: { cents: 250, unit: "kg" },
  gurke: { cents: 250, unit: "kg" },
  lauch: { cents: 250, unit: "kg" },
  sellerie: { cents: 300, unit: "kg" },
  kürbis: { cents: 250, unit: "kg" },
  süßkartoffel: { cents: 350, unit: "kg" },
  champignon: { cents: 500, unit: "kg" },
  pilz: { cents: 500, unit: "kg" },
  bohne: { cents: 400, unit: "kg" },
  erbse: { cents: 350, unit: "kg" },
  linse: { cents: 300, unit: "kg" },
  kichererbse: { cents: 300, unit: "kg" },
  mais: { cents: 250, unit: "kg" },
  rosenkohl: { cents: 450, unit: "kg" },
  weißkohl: { cents: 200, unit: "kg" },
  rotkohl: { cents: 200, unit: "kg" },
  spargel: { cents: 900, unit: "kg" },
  ingwer: { cents: 800, unit: "kg" },
  chili: { cents: 800, unit: "kg" },
  petersilie: { cents: 800, unit: "kg" },
  basilikum: { cents: 1200, unit: "kg" },
  koriander: { cents: 1200, unit: "kg" },
  dill: { cents: 1000, unit: "kg" },
  schnittlauch: { cents: 1000, unit: "kg" },
  minze: { cents: 1200, unit: "kg" },
  apfel: { cents: 250, unit: "kg" },
  banane: { cents: 180, unit: "kg" },
  beere: { cents: 800, unit: "kg" },
  orange: { cents: 250, unit: "kg" },
  zitrone: { cents: 300, unit: "kg" },
  limette: { cents: 500, unit: "kg" },
  avocado: { cents: 800, unit: "kg" },
  mango: { cents: 500, unit: "kg" },
  ananas: { cents: 300, unit: "kg" },

  // Milch, Käse, Eier
  milch: { cents: 110, unit: "l" },
  butter: { cents: 1000, unit: "kg" },
  sahne: { cents: 300, unit: "l" },
  quark: { cents: 400, unit: "kg" },
  joghurt: { cents: 300, unit: "kg" },
  käse: { cents: 1000, unit: "kg" },
  frischkäse: { cents: 800, unit: "kg" },
  schmand: { cents: 500, unit: "kg" },
  "crème fraîche": { cents: 700, unit: "kg" },
  mozzarella: { cents: 800, unit: "kg" },
  feta: { cents: 1000, unit: "kg" },
  parmesan: { cents: 1800, unit: "kg" },
  halloumi: { cents: 1200, unit: "kg" },
  buttermilch: { cents: 150, unit: "l" },
  ei: { cents: 35, unit: "piece" },

  // Vorrat und Gewürze
  reis: { cents: 250, unit: "kg" },
  nudel: { cents: 200, unit: "kg" },
  pasta: { cents: 200, unit: "kg" },
  spaghetti: { cents: 200, unit: "kg" },
  mehl: { cents: 100, unit: "kg" },
  zucker: { cents: 120, unit: "kg" },
  salz: { cents: 50, unit: "kg" },
  pfeffer: { cents: 3000, unit: "kg" },
  öl: { cents: 900, unit: "l" },
  olivenöl: { cents: 900, unit: "l" },
  essig: { cents: 400, unit: "l" },
  sojasauce: { cents: 500, unit: "l" },
  tomatenmark: { cents: 600, unit: "kg" },
  kokosmilch: { cents: 500, unit: "l" },
  brühe: { cents: 500, unit: "l" },
  wein: { cents: 500, unit: "l" },
  bier: { cents: 300, unit: "l" },
  senf: { cents: 500, unit: "kg" },
  mayonnaise: { cents: 600, unit: "kg" },
  honig: { cents: 1200, unit: "kg" },
  zimt: { cents: 3000, unit: "kg" },
  curry: { cents: 3000, unit: "kg" },
  paprikapulver: { cents: 3000, unit: "kg" },
  kreuzkümmel: { cents: 3000, unit: "kg" },
  oregano: { cents: 4000, unit: "kg" },
  thymian: { cents: 4000, unit: "kg" },
  rosmarin: { cents: 4000, unit: "kg" },
  lorbeer: { cents: 4000, unit: "kg" },
  muskat: { cents: 4000, unit: "kg" },
  backpulver: { cents: 1000, unit: "kg" },
  hefe: { cents: 1500, unit: "kg" },
  stärke: { cents: 500, unit: "kg" },
  semmelbrösel: { cents: 300, unit: "kg" },
  mandel: { cents: 1500, unit: "kg" },
  nuss: { cents: 1800, unit: "kg" },
  walnuss: { cents: 1800, unit: "kg" },
  haselnuss: { cents: 1800, unit: "kg" },
  erdnuss: { cents: 1200, unit: "kg" },
  sesam: { cents: 1500, unit: "kg" },
  leinsamen: { cents: 800, unit: "kg" },
  kokosraspel: { cents: 1200, unit: "kg" },
  dattel: { cents: 1200, unit: "kg" },
  rosine: { cents: 800, unit: "kg" },
  olive: { cents: 1000, unit: "kg" },
  kaper: { cents: 2000, unit: "kg" },
  gewürzgurke: { cents: 500, unit: "kg" },
  sauerkraut: { cents: 300, unit: "kg" },
  "passierte tomate": { cents: 250, unit: "kg" },
  dosentomate: { cents: 250, unit: "kg" },
};

const PIECE_UNITS = new Set([
  "stück",
  "stueck",
  "dose",
  "dosen",
  "bund",
  "zehe",
  "zehen",
  "kopf",
  "köpfe",
  "scheibe",
  "scheiben",
  "packung",
  "packungen",
  "päckchen",
  "glas",
  "gläser",
  "beutel",
  "netz",
  "rolle",
  "flasche",
  "flaschen",
  "becher",
  "würfel",
  "portion",
  "portionen",
]);

function normalizedUnit(unit: string | null): string {
  return (unit ?? "").trim().toLocaleLowerCase("de-DE");
}

function fallbackPrice(unit: string): IngredientPrice {
  if (PIECE_UNITS.has(unit)) return { cents: 80, unit: "piece" };
  if (unit === "l" || unit === "ml") return { cents: 300, unit: "l" };
  return { cents: 300, unit: "kg" };
}

/** Sucht zuerst den ganzen Namen, dann den längsten passenden Zutatenschlüssel. */
export function priceForIngredient(name: string, unit: string | null = null): IngredientPrice {
  const key = normalizeIngredientKey(name);
  const exact = INGREDIENT_PRICES[key];
  if (exact) return exact;

  let best: { key: string; price: IngredientPrice } | null = null;
  for (const [candidate, price] of Object.entries(INGREDIENT_PRICES)) {
    if (candidate.length < 4 || !key.includes(candidate)) continue;
    if (!best || candidate.length > best.key.length) best = { key: candidate, price };
  }
  return best?.price ?? fallbackPrice(normalizedUnit(unit));
}

function amountForUnit(amount: number | null, unit: string): number {
  if (amount !== null && Number.isFinite(amount) && amount > 0) return amount;
  if (unit === "g" || unit === "ml") return 250;
  if (unit === "kg" || unit === "l") return 0.25;
  return 1;
}

/**
 * Schätzt eine Zutat in Cent. Unbekannte Zutaten bekommen einen groben
 * Richtwert nach Einheit; die Anzeige bleibt trotzdem „geschätzt“.
 */
export function estimateIngredientCents(ingredient: RecipeIngredient): number {
  if (!ingredient.name.trim()) return 0;
  const unit = normalizedUnit(ingredient.unit);
  const price = priceForIngredient(ingredient.name, ingredient.unit);
  const amount = amountForUnit(ingredient.amount, unit);

  let cents: number;
  if (unit === "kg") cents = amount * price.cents;
  else if (unit === "g") cents = (amount / 1000) * price.cents;
  else if (unit === "l") cents = amount * price.cents;
  else if (unit === "ml") cents = (amount / 1000) * price.cents;
  else if (unit === "el") cents = amount * (price.unit === "l" ? 0.015 : 0.01) * price.cents;
  else if (unit === "tl") cents = amount * (price.unit === "l" ? 0.005 : 0.003) * price.cents;
  else if (unit === "msp" || unit === "msp." || unit === "prise" || unit === "prisen") {
    cents = amount * 0.001 * price.cents;
  } else if (PIECE_UNITS.has(unit) || unit === "") {
    // "4 Tomaten" hat keine Einheit. Der Kilopreis wird grob auf ein Stück
    // umgelegt, damit aus vier Tomaten keine vier Kilo werden.
    const pieceCents = price.unit === "piece" ? price.cents : price.cents / 10;
    cents = amount * pieceCents;
  } else if (price.unit === "piece") cents = amount * price.cents;
  else if (price.unit === "l") cents = amount * price.cents;
  else cents = amount * price.cents;

  return Math.max(1, Math.round(cents));
}

export interface WeekCostEstimate {
  cents: number;
  perPersonCents: number;
  knownIngredients: number;
  totalIngredients: number;
  estimated: true;
}

/** Summe aller Zutaten der übergebenen Gerichte, auf Cent gerundet. */
export function estimateWeekCost(
  recipes: readonly Pick<RecipeRecord, "ingredients">[],
  peopleCount: number,
): WeekCostEstimate {
  let cents = 0;
  let knownIngredients = 0;
  let totalIngredients = 0;
  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      if (!ingredient.name.trim()) continue;
      totalIngredients += 1;
      const key = normalizeIngredientKey(ingredient.name);
      if (INGREDIENT_PRICES[key] || Object.keys(INGREDIENT_PRICES).some((candidate) => candidate.length >= 4 && key.includes(candidate))) {
        knownIngredients += 1;
      }
      cents += estimateIngredientCents(ingredient);
    }
  }
  const people = Math.max(1, Math.trunc(peopleCount));
  return {
    cents,
    perPersonCents: Math.round(cents / people),
    knownIngredients,
    totalIngredients,
    estimated: true,
  };
}
