import Link from "next/link";
import { forbidden, redirect } from "next/navigation";
import type { Metadata } from "next";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import BoxBars from "@/components/essen/BoxBars";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { Icon } from "@/components/ui/hb";
import "../../wochenpack.css";
import "../../essen/essen.css";
import "./essen-tv.css";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { estimateWeekCost } from "@/lib/wochenpack/prices";
import { euroLabel } from "@/lib/settings/model";
import { getTodayWeather } from "@/lib/weather/today";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kisten am TV · HausBoard" };

export default async function EssenTvPage() {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  const weekKey = weekKeyOf(todayKey());
  const [{ boxes, balance, freeSlots, weekCards }, peopleCount, weather] = await Promise.all([
    loadShelf(weekKey),
    prisma.person.count({ where: { active: true, role: { in: ["ADMIN", "FAMILY"] } } }),
    getTodayWeather(),
  ]);
  const cost = estimateWeekCost(
    weekCards.map((card) => card.recipe),
    Math.max(1, peopleCount),
  );
  return (
    <>
      <TvPagePresence stage="essen" title="Essen" hint="Kiste wählen · mit OK ziehen" />
      <main className="ktv ktv--shelf etv tvframe">
      <TvFace topic="essen" />
      <header className="ktv__top tvframe__head">
        <span className="ktv__brand"><Icon name="plate" size={32} variant="filled" /> Essen</span>
        <span className="ktv__week">Woche {weekKey.split("-W")[1]}</span>
        <span className="ktv__count">{balance} Taler</span>
        <TvClock />
      </header>
      <section className="etv__stage">
        <h1 className="etv__title"><Icon name="chest" size={34} variant="filled" /> Kiste wählen</h1>
        <div className="etv__lead">
          <p className="etv__hint">Mit den Pfeiltasten wählen, mit OK ziehen.</p>
          <div className="etv__facts">
            {weather ? (
              <span>
                Heute: {weather.label}, {weather.temperatureC} °C.
              </span>
            ) : null}
            <span>
              {weekCards.length > 0
                ? `Geschätzt ${euroLabel(cost.cents)} · ${euroLabel(cost.perPersonCents)} pro Person`
                : "Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack."}
            </span>
          </div>
          <div className="etv__links">
            <Link className="etv__collection" href="/tv/kisten">
              <Icon name="chest" size={24} /> Kistenstaffel
            </Link>
            <Link className="etv__collection" href="/tv/essen/duell">
              <Icon name="plate" size={24} /> Koch-Duell
            </Link>
            <Link className="etv__collection" href="/tv/essen/sammlung">
              <Icon name="book" size={24} /> Sammlung ansehen
            </Link>
          </div>
        </div>
        <div className="etv__grid">
          {boxes.map(({ box, revealed, open, active, draws }) => (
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
                {open
                  ? `${revealed} von ${draws} Zügen`
                  : freeSlots === 0
                    ? "Woche voll"
                    : "Noch nicht geöffnet"}
              </span>
            </Link>
          ))}
        </div>
      </section>
      </main>
    </>
  );
}
