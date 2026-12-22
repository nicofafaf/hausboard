import Link from "next/link";
import { redirect } from "next/navigation";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import DesktopRail from "@/components/shell/DesktopRail";
import HousePlan from "@/components/shell/HousePlan";
import TvStageButtons from "@/components/tv/TvStageButtons";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { navFor, primaryNav } from "@/lib/shell/nav";
import { loadStartData } from "@/lib/shell/start-data";
import { startHero, startStrips, weekdayName } from "@/lib/shell/start";
import { buildTaskViews, buildWeekView } from "@/lib/haushalt/board";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { loadScoreEntries } from "@/lib/repo";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute“: eine klare Sache oben, vier große Wege, eine kurze
 * Liste. Kein Karussell, keine versteckten Kacheln. Der Fernseher wird über
 * einen stillen Knopf im Kopf gesteuert.
 */
export default async function TodayStartPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  const dayKey = todayKey();
  const { input, snapshot } = await loadStartData(viewer);
  const hero = startHero(input);
  const todayCards = startStrips(input).find((strip) => strip.id === "heute")?.cards ?? [];
  const items = navFor(viewer.role);

  const tasks = buildTaskViews(snapshot);
  const openHousehold = tasks.filter(
    (task) => task.due && !task.completedInPeriod && !task.voluntary,
  ).length;
  const openWeek = buildWeekView(snapshot).totalOpen;
  const activePeople = snapshot.people.filter((person) => person.active);
  const scores = buildScoreBoard(activePeople, await loadScoreEntries(), dayKey);
  const weekPoints = scores.rows.reduce((sum, row) => sum + row.week, 0);
  const roomCount = snapshot.areas.length;
  const week = weekKeyOf(dayKey).split("-W")[1];

  const tiles = [
    {
      id: "haushalt",
      label: "Haushalt",
      value: openHousehold,
      unit: "offen",
      href: "/haus",
    },
    {
      id: "woche",
      label: "Woche",
      value: openWeek,
      unit: `offen · KW ${week}`,
      href: "/woche",
    },
    {
      id: "raeume",
      label: "Räume",
      value: roomCount,
      unit: "im Haus",
      href: "/haus#raeume",
    },
    {
      id: "punkte",
      label: "Punkte",
      value: weekPoints,
      unit: "diese Woche",
      href: "/verlauf",
    },
  ];

  return (
    <AreaSwipe areas={primaryNav(items).map(({ href, label }) => ({ href, label }))}>
      <main className="home" data-anim="tv">
        <DesktopRail items={items} />

        <header className="home__head">
          <p className="home__brand">
            <span className="home__mark" aria-hidden />
            HausBoard
          </p>
          <p className="home__date">
            {weekdayShort(dayKey)}, {dayKey.slice(8, 10)}.{dayKey.slice(5, 7)}.{dayKey.slice(0, 4)}
          </p>
          <TvStageButtons />
        </header>

        <section className="home__hero" aria-labelledby="home-hero">
          <HousePlan className="home__plan" />
          <div className="home__herotext">
            <h1 className="home__day" id="home-hero">
              {weekdayName(dayKey)}.
            </h1>
            <Link className="home__heroitem" href={hero.href}>
              <span className="home__herotitle">{hero.title}</span>
              <span className="home__herohint">{hero.hint}</span>
              <span className="home__herocta" aria-hidden>
                Öffnen ›
              </span>
            </Link>
          </div>
        </section>

        <nav className="home__tiles" aria-label="Schnellzugriff">
          {tiles.map((tile) => (
            <Link key={tile.id} className={`home__tile home__tile--${tile.id}`} href={tile.href}>
              <span className="home__tilevalue">{tile.value}</span>
              <span className="home__tilelabel">{tile.label}</span>
              <span className="home__tileunit">{tile.unit}</span>
            </Link>
          ))}
        </nav>

        <section className="home__today" aria-labelledby="home-today">
          <h2 className="home__sectiontitle" id="home-today">
            Heute dran
          </h2>
          <ul className="home__list">
            {todayCards.slice(0, 4).map((card) => (
              <li key={card.id}>
                <Link className="home__row" href={card.href}>
                  <span className="home__rowtitle">{card.title}</span>
                  <span className="home__rowmeta">{card.meta}</span>
                  <span className="home__rowarrow" aria-hidden>
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <BottomNav items={items} activeHref="/" />
      </main>
    </AreaSwipe>
  );
}
