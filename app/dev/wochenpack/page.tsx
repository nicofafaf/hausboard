import WeekPackExperience from "@/components/wochenpack/WeekPackExperience";
import { requireAdminPage } from "@/lib/auth";
import WeekPackTv from "@/components/wochenpack/WeekPackTv";
import WeekMeals from "@/components/wochenpack/WeekMeals";
import type { WeekPackView } from "@/lib/wochenpack/store";
import type { RecipeRecord } from "@/lib/wochenpack/recipes";
import { classifyStage } from "@/lib/wochenpack/stages";
import "../../wochenpack.css";

export const dynamic = "force-dynamic";

const names = [
  "Kichererbsen-Tomaten-Eintopf",
  "Linsen-Karotten-Eintopf",
  "Hähnchen-Curry mit Brokkoli",
  "Ofen-Lachs auf buntem Blechgemüse",
  "Gefüllte Paprika Low-Carb",
  "Blumenkohl-Pizzaboden",
  "Schoko-Mousse mit Avocado",
];

const recipes: RecipeRecord[] = names.map((name, index) => ({
  id: `demo-${index}`,
  box: 1,
  group: "Demo",
  name,
  timeMinutes: [25, 30, 25, 40, 35, 40, 10][index],
  costCents: [120, 50, 230, 420, 425, 165, 140][index],
  tags: index % 2 === 0 ? "LC" : "Keto",
  normal: "",
  lowCarb: "",
  keto: "",
  hint: "",
  ingredients: [
    { name: "Tomaten", amount: 4, unit: null, quantityText: "4", raw: "Tomaten 4" },
    { name: "Zwiebel", amount: 1, unit: null, quantityText: "1", raw: "Zwiebel 1" },
    { name: "Olivenöl", amount: 3, unit: "EL", quantityText: "3 EL", raw: "Olivenöl 3 EL" },
  ],
}));

const pack: WeekPackView = {
  id: "demo-pack",
  weekKey: "2026-W50",
  startsOn: "2026-12-07",
  theme: "#0b0d10",
  accent: "#c9a227",
  boxId: "alltag",
  active: true,
  pricePaid: 0,
  revealedCount: 0,
  timeBudget: null,
  leftovers: [],
  freeSwapUsed: false,
  paidSwapUsed: false,
  openedAt: null,
  lockedAt: null,
  cards: recipes.map((recipe, index) => ({
    id: `demo-card-${index}`,
    drawIndex: index,
    dayIndex: index,
    stage: classifyStage(recipe),
    fitNote: null,
    isNewStage: false,
    recipe,
  })),
};

export default async function DevWochenpackPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; tv?: string }>;
}) {
  await requireAdminPage();
  const params = await searchParams;
  const view = params.view ?? "pack";
  const opened = view === "fan" || view === "week";
  const shown: WeekPackView = {
    ...pack,
    revealedCount: opened ? 7 : 0,
    openedAt: opened ? new Date().toISOString() : null,
    lockedAt: view === "week" ? new Date().toISOString() : null,
  };

  if (params.tv === "1") {
    return <WeekPackTv pack={shown} locked={Boolean(shown.lockedAt)} peopleCount={3} />;
  }

  if (view === "week") {
    return (
      <main className="devwoche">
        <p className="eyebrow">Woche 50</p>
        <h1>Woche</h1>
        <WeekMeals pack={shown} />
      </main>
    );
  }

  return (
    <main className="devpack">
      <WeekPackExperience pack={shown} locked={Boolean(shown.lockedAt)} peopleCount={3} />
    </main>
  );
}
