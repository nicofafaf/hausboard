/**
 * Teller und Belag für jedes Gericht.
 *
 * Alles ist aus der Gericht-ID ableitbar: dieselbe ID ergibt immer dieselbe
 * Kategorie, dieselbe Akzentfarbe und dieselbe Garnitur-Position. Die
 * Kategorie kommt zuerst aus Name, Gruppe und Tags; unbekannte Gerichte
 * bekommen eine feste Kategorie aus dem Hash. So bleibt eine Bohnensuppe
 * eine Suppe, und trotzdem sieht jedes Gericht anders aus.
 *
 * Farben: nur Messing, Papier, dunkles Rotbraun und Oliv. Kein Neon.
 */

export type TellerForm =
  | "rund"
  | "tief"
  | "eckig"
  | "brett"
  | "schale"
  | "pfanne"
  | "glas"
  | "stein";

export type BelagForm =
  | "nudeln"
  | "fleisch"
  | "suppe"
  | "eintopf"
  | "salat"
  | "fisch"
  | "pizza"
  | "auflauf"
  | "curry"
  | "reis"
  | "burger"
  | "brot"
  | "kuchen"
  | "dessert"
  | "obst"
  | "gemuese"
  | "grill"
  | "eier"
  | "kloesse"
  | "wrap"
  | "sushi"
  | "pfannkuchen"
  | "kartoffel"
  | "pilz"
  | "kaese"
  | "wurst"
  | "muschel"
  | "vegan"
  | "kind";

export type Garnitur =
  | "petersilie"
  | "dill"
  | "basilikum"
  | "sesam"
  | "zitrone"
  | "chili"
  | "beere"
  | "mandel"
  | "kresse"
  | "pfeffer"
  | "kaese"
  | "zwiebel";

export interface DishCategory {
  id: string;
  label: string;
  plate: TellerForm;
  base: BelagForm;
  sauce: string;
  garnish: Garnitur;
  keywords: string[];
}

export interface GarnishPosition {
  x: number;
  y: number;
  rotate: number;
}

export interface DishLook {
  category: DishCategory;
  accent: string;
  garnishPosition: GarnishPosition;
  hash: number;
}

/** Nur diese zehn Töne sind erlaubt. */
export const DISH_ACCENTS = [
  "#c9a227",
  "#e2c04d",
  "#a8831a",
  "#f2efe9",
  "#d8d2c4",
  "#7a3f2a",
  "#8f4a32",
  "#5f6b3a",
  "#7d8a4a",
  "#4f5a2e",
] as const;

/**
 * Fünf Plätze an den Rändern. Unten in der Mitte liegt nichts: dort wirkt
 * jede Garnitur wie ein Mund.
 */
export const DISH_GARNISH_POSITIONS: GarnishPosition[] = [
  { x: 138, y: 78, rotate: 18 },
  { x: 62, y: 78, rotate: -18 },
  { x: 138, y: 140, rotate: 162 },
  { x: 62, y: 140, rotate: 198 },
  { x: 100, y: 62, rotate: 0 },
];

/**
 * 60 Kategorien. Jede hat Tellerform, Belag-Grundform, Saucenfarbe und
 * Garnitur. Die Schlüsselwörter ordnen echte Gerichte zu.
 */
export const DISH_CATEGORIES: DishCategory[] = [
  {
    id: "pasta",
    label: "Pasta",
    plate: "rund",
    base: "nudeln",
    sauce: "#c9a227",
    garnish: "basilikum",
    keywords: ["pasta", "nudel", "penne", "fusilli", "tagliatelle", "rigatoni"],
  },
  {
    id: "spaghetti",
    label: "Spaghetti",
    plate: "rund",
    base: "nudeln",
    sauce: "#8f4a32",
    garnish: "basilikum",
    keywords: ["spaghetti", "bolognese", "carbonara", "aglio", "arrabbiata"],
  },
  {
    id: "lasagne",
    label: "Lasagne",
    plate: "eckig",
    base: "auflauf",
    sauce: "#8f4a32",
    garnish: "kaese",
    keywords: ["lasagne", "lasagna"],
  },
  {
    id: "gnocchi",
    label: "Gnocchi",
    plate: "rund",
    base: "kloesse",
    sauce: "#d8d2c4",
    garnish: "petersilie",
    keywords: ["gnocchi"],
  },
  {
    id: "spaetzle",
    label: "Spätzle",
    plate: "rund",
    base: "nudeln",
    sauce: "#e2c04d",
    garnish: "petersilie",
    keywords: ["spätzle", "spaetzle", "spätzli", "spaetzli"],
  },
  {
    id: "knoedel",
    label: "Knödel",
    plate: "rund",
    base: "kloesse",
    sauce: "#d8d2c4",
    garnish: "petersilie",
    keywords: ["knödel", "knoedel", "klöße", "kloesse", "klopse", "kloss"],
  },
  {
    id: "schnitzel",
    label: "Schnitzel",
    plate: "rund",
    base: "fleisch",
    sauce: "#a8831a",
    garnish: "zitrone",
    keywords: ["schnitzel", "kotelett", "cordon", "piccata"],
  },
  {
    id: "steak",
    label: "Steak",
    plate: "rund",
    base: "fleisch",
    sauce: "#7a3f2a",
    garnish: "pfeffer",
    keywords: ["steak", "rumpsteak", "entrecôte", "entrecote", "filet"],
  },
  {
    id: "braten",
    label: "Braten",
    plate: "eckig",
    base: "fleisch",
    sauce: "#7a3f2a",
    garnish: "pfeffer",
    keywords: [
      "braten",
      "roast",
      "keule",
      "karree",
      "lamm",
      "pute",
      "gans",
      "ente",
      "hähnchen",
      "haehnchen",
      "hühnchen",
      "huehnchen",
      "huhn",
      "frikadelle",
      "bulette",
    ],
  },
  {
    id: "roulade",
    label: "Roulade",
    plate: "rund",
    base: "fleisch",
    sauce: "#8f4a32",
    garnish: "petersilie",
    keywords: ["roulade", "rouladen"],
  },
  {
    id: "gulasch",
    label: "Gulasch",
    plate: "tief",
    base: "eintopf",
    sauce: "#8f4a32",
    garnish: "pfeffer",
    keywords: ["gulasch", "goulash"],
  },
  {
    id: "currywurst",
    label: "Currywurst",
    plate: "eckig",
    base: "wurst",
    sauce: "#c9a227",
    garnish: "zwiebel",
    keywords: ["currywurst"],
  },
  {
    id: "bratwurst",
    label: "Bratwurst",
    plate: "eckig",
    base: "wurst",
    sauce: "#a8831a",
    garnish: "zwiebel",
    keywords: ["bratwurst", "wurst", "würstchen", "wuerstchen", "salami"],
  },
  {
    id: "suppe",
    label: "Suppe",
    plate: "tief",
    base: "suppe",
    sauce: "#e2c04d",
    garnish: "petersilie",
    keywords: ["suppe", "brühe", "bruehe", "bouillon", "bohnensuppe", "kartoffelsuppe", "kürbissuppe", "kuerbissuppe", "currysuppe"],
  },
  {
    id: "eintopf",
    label: "Eintopf",
    plate: "tief",
    base: "eintopf",
    sauce: "#7a3f2a",
    garnish: "petersilie",
    keywords: ["eintopf", "linseneintopf", "erbseneintopf", "stew"],
  },
  {
    id: "chili",
    label: "Chili",
    plate: "tief",
    base: "eintopf",
    sauce: "#8f4a32",
    garnish: "chili",
    keywords: ["chili", "sin carne", "con carne"],
  },
  {
    id: "ramen",
    label: "Ramen",
    plate: "tief",
    base: "suppe",
    sauce: "#a8831a",
    garnish: "sesam",
    keywords: ["ramen", "nudelsuppe"],
  },
  {
    id: "pho",
    label: "Pho",
    plate: "tief",
    base: "suppe",
    sauce: "#d8d2c4",
    garnish: "kresse",
    keywords: ["pho", "vietnamesisch"],
  },
  {
    id: "salat",
    label: "Salat",
    plate: "schale",
    base: "salat",
    sauce: "#5f6b3a",
    garnish: "kresse",
    keywords: [
      "salat",
      "griechischer",
      "rucola",
      "feldsalat",
      "endivien",
      "kartoffelsalat",
      "nudelsalat",
    ],
  },
  {
    id: "bowl",
    label: "Bowl",
    plate: "schale",
    base: "vegan",
    sauce: "#7d8a4a",
    garnish: "sesam",
    keywords: ["bowl", "buddha", "grain"],
  },
  {
    id: "poke",
    label: "Poke",
    plate: "schale",
    base: "sushi",
    sauce: "#5f6b3a",
    garnish: "sesam",
    keywords: ["poke", "ceviche"],
  },
  {
    id: "fisch",
    label: "Fisch",
    plate: "rund",
    base: "fisch",
    sauce: "#d8d2c4",
    garnish: "zitrone",
    keywords: ["fisch", "forelle", "brasse", "kabeljau", "zander", "matjes"],
  },
  {
    id: "lachs",
    label: "Lachs",
    plate: "rund",
    base: "fisch",
    sauce: "#8f4a32",
    garnish: "dill",
    keywords: ["lachs", "salmon"],
  },
  {
    id: "garnelen",
    label: "Garnelen",
    plate: "pfanne",
    base: "muschel",
    sauce: "#8f4a32",
    garnish: "chili",
    keywords: ["garnele", "garnelen", "shrimp", "scampi"],
  },
  {
    id: "muscheln",
    label: "Muscheln",
    plate: "tief",
    base: "muschel",
    sauce: "#5f6b3a",
    garnish: "petersilie",
    keywords: ["muschel", "muscheln", "miesmuschel"],
  },
  {
    id: "sushi",
    label: "Sushi",
    plate: "brett",
    base: "sushi",
    sauce: "#5f6b3a",
    garnish: "sesam",
    keywords: ["sushi", "maki", "nigiri"],
  },
  {
    id: "pizza",
    label: "Pizza",
    plate: "rund",
    base: "pizza",
    sauce: "#8f4a32",
    garnish: "basilikum",
    keywords: ["pizza", "margherita", "diavola"],
  },
  {
    id: "calzone",
    label: "Calzone",
    plate: "rund",
    base: "pizza",
    sauce: "#c9a227",
    garnish: "basilikum",
    keywords: ["calzone"],
  },
  {
    id: "auflauf",
    label: "Auflauf",
    plate: "eckig",
    base: "auflauf",
    sauce: "#d8d2c4",
    garnish: "kaese",
    keywords: ["auflauf", "casserole"],
  },
  {
    id: "gratin",
    label: "Gratin",
    plate: "eckig",
    base: "auflauf",
    sauce: "#e2c04d",
    garnish: "kaese",
    keywords: ["gratin", "kartoffelgratin"],
  },
  {
    id: "quiche",
    label: "Quiche",
    plate: "rund",
    base: "pizza",
    sauce: "#e2c04d",
    garnish: "kresse",
    keywords: ["quiche", "tarte", "fladen"],
  },
  {
    id: "curry",
    label: "Curry",
    plate: "tief",
    base: "curry",
    sauce: "#c9a227",
    garnish: "kresse",
    keywords: ["curry", "korma", "masala", "tikka"],
  },
  {
    id: "reis",
    label: "Reis",
    plate: "rund",
    base: "reis",
    sauce: "#d8d2c4",
    garnish: "sesam",
    keywords: ["reis", "reisgericht", "pilaw"],
  },
  {
    id: "risotto",
    label: "Risotto",
    plate: "rund",
    base: "reis",
    sauce: "#e2c04d",
    garnish: "petersilie",
    keywords: ["risotto", "risi"],
  },
  {
    id: "paella",
    label: "Paella",
    plate: "pfanne",
    base: "reis",
    sauce: "#c9a227",
    garnish: "zitrone",
    keywords: ["paella", "pfanne"],
  },
  {
    id: "asiatisch",
    label: "Asiatisch",
    plate: "pfanne",
    base: "nudeln",
    sauce: "#a8831a",
    garnish: "sesam",
    keywords: ["asiatisch", "wok", "pad thai", "soba", "udon"],
  },
  {
    id: "burger",
    label: "Burger",
    plate: "brett",
    base: "burger",
    sauce: "#8f4a32",
    garnish: "zwiebel",
    keywords: ["burger", "cheeseburger", "hamburger"],
  },
  {
    id: "sandwich",
    label: "Sandwich",
    plate: "brett",
    base: "brot",
    sauce: "#d8d2c4",
    garnish: "kresse",
    keywords: ["sandwich", "club", "toast"],
  },
  {
    id: "wrap",
    label: "Wrap",
    plate: "brett",
    base: "wrap",
    sauce: "#7d8a4a",
    garnish: "kresse",
    keywords: ["wrap", "burrito", "döner", "doener"],
  },
  {
    id: "taco",
    label: "Taco",
    plate: "brett",
    base: "wrap",
    sauce: "#c9a227",
    garnish: "chili",
    keywords: ["taco", "quesadilla", "enchilada"],
  },
  {
    id: "fruehstueck",
    label: "Frühstück",
    plate: "rund",
    base: "eier",
    sauce: "#e2c04d",
    garnish: "petersilie",
    keywords: ["frühstück", "fruehstueck", "breakfast", "rührei", "ruehrei", "spiegelei"],
  },
  {
    id: "brot",
    label: "Brot",
    plate: "brett",
    base: "brot",
    sauce: "#a8831a",
    garnish: "sesam",
    keywords: ["brot", "brötchen", "broetchen", "baguette", "focaccia", "bruschetta"],
  },
  {
    id: "kuchen",
    label: "Kuchen",
    plate: "rund",
    base: "kuchen",
    sauce: "#c9a227",
    garnish: "mandel",
    keywords: ["kuchen", "cake", "streusel", "apfelkuchen"],
  },
  {
    id: "torte",
    label: "Torte",
    plate: "rund",
    base: "kuchen",
    sauce: "#e2c04d",
    garnish: "beere",
    keywords: ["torte", "tart", "cheesecake"],
  },
  {
    id: "dessert",
    label: "Dessert",
    plate: "glas",
    base: "dessert",
    sauce: "#d8d2c4",
    garnish: "beere",
    keywords: ["dessert", "nachtisch", "mousse", "tiramisu"],
  },
  {
    id: "pudding",
    label: "Pudding",
    plate: "glas",
    base: "dessert",
    sauce: "#e2c04d",
    garnish: "mandel",
    keywords: ["pudding", "flammeri", "creme", "milchreis", "grießbrei", "griessbrei"],
  },
  {
    id: "eis",
    label: "Eis",
    plate: "schale",
    base: "dessert",
    sauce: "#f2efe9",
    garnish: "beere",
    keywords: ["eis", "eiscreme", "gelato", "sorbet"],
  },
  {
    id: "obst",
    label: "Obst",
    plate: "schale",
    base: "obst",
    sauce: "#c9a227",
    garnish: "beere",
    keywords: ["obst", "apfelmus", "apfel", "banane", "birne", "pfirsich"],
  },
  {
    id: "beeren",
    label: "Beeren",
    plate: "schale",
    base: "obst",
    sauce: "#7a3f2a",
    garnish: "beere",
    keywords: ["beere", "beeren", "erdbeere", "himbeere", "heidelbeere"],
  },
  {
    id: "gemuese",
    label: "Gemüse",
    plate: "rund",
    base: "gemuese",
    sauce: "#5f6b3a",
    garnish: "petersilie",
    keywords: ["gemüse", "gemuese", "brokkoli", "blumenkohl", "möhre", "moehre", "zucchini"],
  },
  {
    id: "kartoffel",
    label: "Kartoffel",
    plate: "rund",
    base: "kartoffel",
    sauce: "#d8d2c4",
    garnish: "petersilie",
    keywords: ["kartoffel", "kartoffeln", "püree", "puree"],
  },
  {
    id: "pilz",
    label: "Pilz",
    plate: "pfanne",
    base: "pilz",
    sauce: "#7a3f2a",
    garnish: "petersilie",
    keywords: ["pilz", "pilze", "champignon", "pfifferling"],
  },
  {
    id: "grill",
    label: "Grill",
    plate: "brett",
    base: "grill",
    sauce: "#7a3f2a",
    garnish: "pfeffer",
    keywords: ["grill", "grillen", "bbq", "spieß", "spiess"],
  },
  {
    id: "vegan",
    label: "Vegan",
    plate: "schale",
    base: "vegan",
    sauce: "#7d8a4a",
    garnish: "kresse",
    keywords: ["vegan", "vegane", "pflanzlich"],
  },
  {
    id: "vegetarisch",
    label: "Vegetarisch",
    plate: "schale",
    base: "gemuese",
    sauce: "#5f6b3a",
    garnish: "basilikum",
    keywords: ["vegetarisch", "vegetarische", "fleischlos"],
  },
  {
    id: "kind",
    label: "Kindergericht",
    plate: "rund",
    base: "kind",
    sauce: "#e2c04d",
    garnish: "kresse",
    keywords: ["kind", "kinder", "nuggets", "pommes", "fischstäbchen", "fischstaebchen"],
  },
  {
    id: "pfannkuchen",
    label: "Pfannkuchen",
    plate: "rund",
    base: "pfannkuchen",
    sauce: "#c9a227",
    garnish: "beere",
    keywords: ["pfannkuchen", "pancake", "crêpe", "crepe", "palatschinke"],
  },
  {
    id: "omelett",
    label: "Omelett",
    plate: "rund",
    base: "eier",
    sauce: "#e2c04d",
    garnish: "petersilie",
    keywords: ["omelett", "omelette", "frittata"],
  },
  {
    id: "kaese",
    label: "Käse",
    plate: "brett",
    base: "kaese",
    sauce: "#e2c04d",
    garnish: "pfeffer",
    keywords: ["käse", "kaese", "camembert", "brie", "raclette", "fondue"],
  },
  {
    id: "brotzeit",
    label: "Brotzeit",
    plate: "brett",
    base: "brot",
    sauce: "#a8831a",
    garnish: "zwiebel",
    keywords: ["brotzeit", "vesper", "jause", "charcuterie", "antipasti", "tapas"],
  },
];

/**
 * Drei Zutaten je Kategorie. Sie stehen auf der Karte, wenn ein Gericht
 * keine eigenen Zutaten mitbringt – nie eine leere Zeile.
 */
export const CATEGORY_INGREDIENTS: Record<string, string[]> = {
  pasta: ["Nudeln", "Tomaten", "Parmesan"],
  spaghetti: ["Spaghetti", "Hackfleisch", "Tomaten"],
  lasagne: ["Lasagneplatten", "Béchamel", "Käse"],
  gnocchi: ["Gnocchi", "Butter", "Salbei"],
  spaetzle: ["Spätzle", "Butter", "Käse"],
  knoedel: ["Semmelwürfel", "Milch", "Petersilie"],
  schnitzel: ["Schnitzel", "Mehl", "Zitrone"],
  steak: ["Rindersteak", "Butter", "Pfeffer"],
  braten: ["Braten", "Zwiebeln", "Rotwein"],
  roulade: ["Rouladen", "Speck", "Gurke"],
  gulasch: ["Rindfleisch", "Paprika", "Zwiebeln"],
  currywurst: ["Bratwurst", "Currypulver", "Ketchup"],
  bratwurst: ["Bratwurst", "Senf", "Brötchen"],
  suppe: ["Brühe", "Gemüse", "Petersilie"],
  eintopf: ["Linsen", "Kartoffeln", "Möhren"],
  chili: ["Hackfleisch", "Bohnen", "Chili"],
  ramen: ["Nudeln", "Brühe", "Ei"],
  pho: ["Reisnudeln", "Brühe", "Kräuter"],
  salat: ["Salat", "Gurke", "Dressing"],
  bowl: ["Reis", "Gemüse", "Sesam"],
  poke: ["Reis", "Lachs", "Avocado"],
  fisch: ["Fischfilet", "Zitrone", "Butter"],
  lachs: ["Lachs", "Zitrone", "Dill"],
  garnelen: ["Garnelen", "Knoblauch", "Chili"],
  muscheln: ["Muscheln", "Weißwein", "Petersilie"],
  sushi: ["Reis", "Nori", "Fisch"],
  pizza: ["Teig", "Tomaten", "Mozzarella"],
  calzone: ["Teig", "Schinken", "Käse"],
  auflauf: ["Nudeln", "Käse", "Sahne"],
  gratin: ["Kartoffeln", "Sahne", "Käse"],
  quiche: ["Teig", "Eier", "Speck"],
  curry: ["Currypaste", "Kokosmilch", "Reis"],
  reis: ["Reis", "Brühe", "Frühlingszwiebeln"],
  risotto: ["Reis", "Brühe", "Parmesan"],
  paella: ["Reis", "Safran", "Meeresfrüchte"],
  asiatisch: ["Nudeln", "Sojasoße", "Gemüse"],
  burger: ["Brötchen", "Patty", "Käse"],
  sandwich: ["Brot", "Belag", "Salat"],
  wrap: ["Tortilla", "Füllung", "Salat"],
  taco: ["Tortilla", "Hackfleisch", "Salsa"],
  fruehstueck: ["Eier", "Brot", "Butter"],
  brot: ["Mehl", "Wasser", "Hefe"],
  kuchen: ["Mehl", "Zucker", "Butter"],
  torte: ["Biskuit", "Sahne", "Beeren"],
  dessert: ["Sahne", "Zucker", "Früchte"],
  pudding: ["Milch", "Stärke", "Zucker"],
  eis: ["Milch", "Zucker", "Vanille"],
  obst: ["Obst", "Zitrone", "Minze"],
  beeren: ["Beeren", "Zucker", "Sahne"],
  gemuese: ["Gemüse", "Öl", "Kräuter"],
  kartoffel: ["Kartoffeln", "Butter", "Salz"],
  pilz: ["Pilze", "Zwiebeln", "Sahne"],
  grill: ["Fleisch", "Paprika", "Öl"],
  vegan: ["Gemüse", "Hülsenfrüchte", "Öl"],
  vegetarisch: ["Gemüse", "Käse", "Kräuter"],
  kind: ["Nudeln", "Tomatensoße", "Käse"],
  pfannkuchen: ["Mehl", "Milch", "Eier"],
  omelett: ["Eier", "Butter", "Schnittlauch"],
  kaese: ["Käse", "Brot", "Trauben"],
  brotzeit: ["Brot", "Käse", "Wurst"],
};

export function categoryIngredients(category: DishCategory): string[] {
  return CATEGORY_INGREDIENTS[category.id] ?? [category.label];
}

/** FNV-1a, 32 Bit: stabil über Server, Browser und Tests. */
export function hashDishId(id: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function lower(value: string | undefined): string {
  return (value ?? "").toLowerCase();
}

/** Ganzes Wort, nicht Teilwort: „Reis" darf nicht „Eis" treffen. */
function hasKeyword(text: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-zäöüß0-9])${escaped}([^a-zäöüß0-9]|$)`).test(text);
}

/**
 * Ab vier Zeichen zählt auch ein Teilwort: „Entenbrust“ enthält „ente“,
 * „Milchreis“ enthält „reis“. Kürzere Wörter müssen ganz dastehen, sonst
 * träfe „Eis“ das Wort „Preis“.
 */
function hits(text: string, keyword: string): boolean {
  return keyword.length >= 4 ? text.includes(keyword) : hasKeyword(text, keyword);
}

/**
 * Das längste passende Schlüsselwort gewinnt: „Kartoffelgratin“ schlägt
 * „Kartoffel“, „Kartoffelsalat“ schlägt „Kartoffel“, „Currysuppe“ schlägt
 * „Curry“. Bei Gleichstand entscheidet die Reihenfolge der Liste.
 */
function bestCategory(text: string): DishCategory | null {
  if (!text.trim()) return null;
  let best: DishCategory | null = null;
  let bestScore = 0;
  for (const category of DISH_CATEGORIES) {
    let score = 0;
    for (const keyword of category.keywords) {
      if (keyword.length > score && hits(text, keyword)) score = keyword.length;
    }
    if (score > bestScore) {
      best = category;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Kategorie, Akzent und Garnitur. Gleiche Eingabe, gleiches Ergebnis.
 */
export function dishLook(input: {
  id: string;
  name?: string;
  group?: string;
  tags?: string;
}): DishLook {
  const hash = hashDishId(input.id);
  // Erst der Name, dann Gruppe und Tags: „Lasagne“ bleibt Lasagne, auch
  // wenn die Gruppe „Pasta“ heißt. Ohne Treffer entscheidet der Hash.
  const category =
    bestCategory(lower(input.name)) ??
    bestCategory(`${lower(input.group)} ${lower(input.tags)}`) ??
    DISH_CATEGORIES[hash % DISH_CATEGORIES.length];
  const accent = DISH_ACCENTS[(hash >>> 8) % DISH_ACCENTS.length];
  // Suppen, Eintöpfe und Schalen tragen die Garnitur oben am Rand, nicht
  // unten in der Mitte: dort sieht ein Blatt wie ein Mund aus.
  const topOnly =
    category.base === "suppe" ||
    category.base === "eintopf" ||
    category.base === "curry" ||
    category.base === "reis" ||
    category.base === "vegan";
  const positions = topOnly
    ? [DISH_GARNISH_POSITIONS[0], DISH_GARNISH_POSITIONS[1], DISH_GARNISH_POSITIONS[4]]
    : DISH_GARNISH_POSITIONS;
  const garnishPosition = positions[(hash >>> 16) % positions.length];
  return { category, accent, garnishPosition, hash };
}

export function categoryForDish(input: {
  id: string;
  name?: string;
  group?: string;
  tags?: string;
}): DishCategory {
  return dishLook(input).category;
}
