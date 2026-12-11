import Link from "next/link";
import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import BoxBars from "@/components/essen/BoxBars";
import "../../wochenpack.css";
import "../../essen/essen.css";
import "./essen-tv.css";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kisten am TV · HausBoard" };

export default async function EssenTvPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const weekKey = weekKeyOf(todayKey());
  const { boxes, balance } = await loadShelf(weekKey);
  return (
    <main className="ktv ktv--shelf etv">
      <header className="ktv__top">
        <span className="ktv__brand">Essen</span>
        <span className="ktv__week">Woche {weekKey.split("-W")[1]}</span>
        <span className="ktv__count">{balance} Taler</span>
      </header>
      <section className="etv__stage">
        <h1 className="etv__title">Kiste wählen</h1>
        <div className="etv__lead">
          <p className="etv__hint">Mit den Pfeiltasten wählen, mit OK ziehen.</p>
          <Link className="etv__collection" href="/tv/essen/sammlung">
            Sammlung ansehen
          </Link>
        </div>
        <div className="etv__grid">
          {boxes.map(({ box, revealed, open, active }) => (
            <Link
              className={`etv__box${active ? " is-active" : ""}`}
              href={`/tv/essen/${box.id}`}
              key={box.id}
            >
              <span className="etv__price">{box.price === 0 ? "Gratis" : `${box.price} Taler`}</span>
              <strong className="etv__name">{box.label}</strong>
              <span className="etv__target">{box.target}</span>
              <BoxBars boxId={box.id} />
              <span className="etv__state">
                {open ? `${revealed} von 7 Zügen` : "Noch nicht geöffnet"}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
