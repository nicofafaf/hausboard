/**
 * Wochenblock auf /essen: echte Gerichte aus der Speisekarte zeigen, solange
 * für diese Woche noch kein Pack gezogen ist. Der Leerzustand bleibt nur für
 * den Fall, dass wirklich kein einziges Gericht vorliegt.
 */
export interface CatalogueDish {
  id: string;
  name: string;
  group: string;
  timeMinutes: number | null;
}

export interface EssenWeekView {
  mode: "active" | "catalogue" | "empty";
  title: string;
  dishes: CatalogueDish[];
  totalRecipes: number;
}

function dishCountLabel(count: number): string {
  return count === 1 ? "1 Gericht" : `${count} Gerichte`;
}

export function essenWeekView(input: {
  active: boolean;
  weekFull: boolean;
  cardCount: number;
  recipes: CatalogueDish[];
  totalRecipes?: number;
}): EssenWeekView {
  const totalRecipes = Math.max(0, input.totalRecipes ?? input.recipes.length);
  if (input.active) {
    return {
      mode: "active",
      title: input.weekFull ? "Die Woche steht." : `${input.cardCount} von 7 Gerichten.`,
      dishes: [],
      totalRecipes,
    };
  }
  if (input.recipes.length > 0 || totalRecipes > 0) {
    return {
      mode: "catalogue",
      title: `${dishCountLabel(Math.max(totalRecipes, input.recipes.length))} in der Speisekarte.`,
      dishes: input.recipes,
      totalRecipes,
    };
  }
  return { mode: "empty", title: "Noch kein Gericht.", dishes: [], totalRecipes: 0 };
}
