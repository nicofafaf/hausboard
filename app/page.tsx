import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import CountUp from "@/components/shell/CountUp";
import DesktopRail from "@/components/shell/DesktopRail";
import HousePlan from "@/components/shell/HousePlan";
import StartCarousel from "@/components/shell/StartCarousel";
import TvStageButtons from "@/components/tv/TvStageButtons";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { now } from "@/lib/clock";
import { todayKey } from "@/lib/date";
import { navFor, primaryNav } from "@/lib/shell/nav";
import { loadStartData } from "@/lib/shell/start-data";
import { formatDayContext } from "@/lib/shell/today";
import { startHero, startStrips, startTiles, weekdayName } from "@/lib/shell/start";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute“: warmes Licht über dem geprägten Grundriss, darunter vier
 * Kacheln und drei Streifen. Am Rechner führt eine schmale Leiste links; die
 * TV-Steuerung liegt hinter einem Knopf im Kopf. Kein Scrollen der Seite.
 */
export default async function TodayStartPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  const dayKey = todayKey();
  const { input } = await loadStartData(viewer);
  const hero = startHero(input);
  const tiles = startTiles(input);
  const strips = startStrips(input);
  const items = navFor(viewer.role);

  return (
    <AreaSwipe areas={primaryNav(items).map(({ href, label }) => ({ href, label }))}>
    <main className="start" data-anim="tv">
      <DesktopRail items={items} />

      <header className="start__head">
        <p className="start__brand">
          <span className="start__mark" aria-hidden />
          HausBoard
        </p>
        <p className="start__date">{formatDayContext(dayKey, now())}</p>
      </header>

      <div className="start__top">
        <section className="start__hero" aria-labelledby="start-hero">
          <span className="start__licht" aria-hidden data-anim="licht" />
          <HousePlan className="start__plan" />
          <div className="start__herotext">
            <h1 className="start__day" id="start-hero">
              {weekdayName(dayKey)}.
            </h1>
            <Link className="start__item" href={hero.href}>
              <span className="start__itemtitle">{hero.title}</span>
              <span className="start__itemhint">{hero.hint}</span>
            </Link>
          </div>
        </section>

        <div className="start__grid">
          {tiles.map((tile, index) => (
            <Link
              key={tile.id}
              className={`start__tile start__tile--${tile.id}${tile.active ? " is-active" : ""}`}
              href={tile.href}
              data-anim="karte"
              style={{ "--i": index } as CSSProperties}
            >
              <CountUp value={tile.value} />
              <span className="start__label">{tile.label}</span>
              <span className="start__unit">{tile.unit}</span>
            </Link>
          ))}
        </div>
      </div>

      <TvStageButtons />

      <div className="start__strips">
        {strips.map((strip) => (
          <StartCarousel key={strip.id} strip={strip} />
        ))}
      </div>

      <BottomNav items={items} activeHref="/" />
    </main>
    </AreaSwipe>
  );
}
