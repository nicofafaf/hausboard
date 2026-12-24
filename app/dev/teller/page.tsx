import DishArt from "@/components/packs/DishArt";
import { requireAdminPage } from "@/lib/auth";
import {
  DISH_ACCENTS,
  DISH_CATEGORIES,
  DISH_GARNISH_POSITIONS,
  hashDishId,
} from "@/lib/packs/teller";

export const metadata = { title: "Teller · 60 Kategorien" };

/** Nachweis: alle 60 Kategorien mit eigener Zeichnung. */
export default async function TellerDevPage() {
  await requireAdminPage();
  return (
    <main>
      <h1>60 Kategorien</h1>
      <p className="dev__label">
        Jede Kategorie mit eigener Tellerform, Belag, Sauce und Garnitur.
      </p>
      <div className="dev__grid">
        {DISH_CATEGORIES.map((category, index) => {
          const hash = hashDishId(category.id);
          const look = {
            category,
            accent: DISH_ACCENTS[(hash >>> 8) % DISH_ACCENTS.length],
            garnishPosition:
              DISH_GARNISH_POSITIONS[(hash >>> 16) % DISH_GARNISH_POSITIONS.length],
            hash,
          };
          return (
            <div className="dev__cell" key={category.id}>
              <div className="dev__art">
                <DishArt look={look} title={category.label} />
              </div>
              <span className="dev__label">
                {index + 1}. {category.label}
              </span>
            </div>
          );
        })}
      </div>
    </main>
  );
}
