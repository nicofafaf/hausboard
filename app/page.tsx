import Link from "next/link";
import { redirect } from "next/navigation";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import DesktopRail from "@/components/shell/DesktopRail";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { todayKey, weekdayShort } from "@/lib/date";
import { navFor, primaryNav } from "@/lib/shell/nav";
import { loadStartData } from "@/lib/shell/start-data";
import { startHero, startStrips, weekdayName } from "@/lib/shell/start";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { residents } from "@/lib/haushalt/residents";
import { loadScoreEntries } from "@/lib/repo";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute“: ein klarer Fokus, eine kurze Liste, sonst nichts.
 * Die vier Kacheln von früher sind weg – die untere Leiste trägt die Wege,
 * und Zahlen stehen nur dort, wo sie etwas sagen.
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
  const activePeople = residents(snapshot.people);
  const scores = buildScoreBoard(activePeople, await loadScoreEntries(), dayKey);
  const weekPoints = scores.rows.reduce((sum, row) => sum + row.week, 0);

  return (
    <AreaSwipe areas={primaryNav(items).map(({ href, label }) => ({ href, label }))}>
      <main className="home" data-anim="tv">
        <DesktopRail items={items} />

        <header className="home__head">
          <p className="home__date">
            {weekdayShort(dayKey)}, {dayKey.slice(8, 10)}.{dayKey.slice(5, 7)}.{dayKey.slice(0, 4)}
          </p>
          <Link className="home__tvopen" href="/fernbedienung" aria-label="TV-Fernbedienung öffnen">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <rect x="2.5" y="4.5" width="19" height="12.5" rx="2.5" />
              <path d="M8 21h8M12 17v4" />
            </svg>
            <span>TV</span>
          </Link>
        </header>

        <section className="home__focus" aria-labelledby="home-hero">
          <Link className="home__hero" href={hero.href}>
            <span className="home__day">{weekdayName(dayKey)}</span>
            <h1 className="home__herotitle" id="home-hero">
              {hero.title}
            </h1>
            <span className="home__herohint">{hero.hint}</span>
            <span className="home__herocta">
              Öffnen
              <span className="home__heroarrow" aria-hidden>
                ›
              </span>
            </span>
          </Link>
        </section>

        <section className="home__today" aria-labelledby="home-today">
          <header className="home__sectionhead">
            <h2 className="home__sectiontitle" id="home-today">
              Heute dran
            </h2>
            {openHousehold > 0 ? (
              <span className="home__sectionmeta">
                {openHousehold} {openHousehold === 1 ? "offen" : "offen"}
              </span>
            ) : null}
          </header>
          {todayCards.length > 0 ? (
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
          ) : (
            <p className="home__quiet">Nichts offen. Der Tag ist frei.</p>
          )}
        </section>

        {weekPoints > 0 ? (
          <Link className="home__points" href="/verlauf">
            <span>
              {weekPoints} {weekPoints === 1 ? "Punkt" : "Punkte"} diese Woche
            </span>
            <span className="home__heroarrow" aria-hidden>
              ›
            </span>
          </Link>
        ) : null}

        <BottomNav items={items} activeHref="/" />
      </main>
    </AreaSwipe>
  );
}
