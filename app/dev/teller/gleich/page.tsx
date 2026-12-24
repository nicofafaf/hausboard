import DishArt from "@/components/packs/DishArt";
import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dishLook } from "@/lib/packs/teller";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teller · gleiches Gericht" };

/** Nachweis: zwei getrennte Aufrufe ergeben dieselbe Zeichnung. */
export default async function GleichDevPage() {
  await requireAdminPage();
  const row =
    (await prisma.recipe.findFirst({
      where: { id: "q-beliebt-lasagne" },
      select: { id: true, name: true, group: true, tags: true },
    })) ??
    (await prisma.recipe.findFirst({
      select: { id: true, name: true, group: true, tags: true },
    }));

  if (!row) {
    return (
      <main>
        <h1>Kein Gericht</h1>
      </main>
    );
  }

  const first = dishLook({
    id: row.id,
    name: row.name,
    group: row.group,
    tags: row.tags,
  });
  const second = dishLook({
    id: row.id,
    name: row.name,
    group: row.group,
    tags: row.tags,
  });
  const same = JSON.stringify(first) === JSON.stringify(second);

  return (
    <main>
      <h1>Gleiches Gericht, gleiches Bild</h1>
      <p className="dev__label">
        {row.name} · {row.id}
      </p>
      <div className="dev__same">
        <div>
          <div className="dev__art">
            <DishArt look={first} title={`${row.name} 1`} />
          </div>
          <span className="dev__label">Aufruf 1</span>
        </div>
        <div>
          <div className="dev__art">
            <DishArt look={second} title={`${row.name} 2`} />
          </div>
          <span className="dev__label">Aufruf 2</span>
        </div>
      </div>
      <p className="dev__code">
        {same
          ? "Gleich: Kategorie, Akzent, Garnitur und Hash stimmen überein."
          : "UNGLEICH"}
        {"\n"}
        {JSON.stringify(
          {
            category: first.category.id,
            accent: first.accent,
            garnish: first.garnishPosition,
            hash: first.hash,
          },
          null,
          2,
        )}
      </p>
    </main>
  );
}
