import Link from "next/link";
import { redirect } from "next/navigation";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import DesktopRail from "@/components/shell/DesktopRail";
import TvLiveBanner from "@/components/tv/TvLiveBanner";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { loginMessageForError } from "@/lib/login/messages";
import { todayKey, weekdayShort } from "@/lib/date";
import { navFor, primaryNav } from "@/lib/shell/nav";
import { loadStartData } from "@/lib/shell/start-data";
import { buildStartBlocks } from "@/lib/shell/startBlocks";
import { startFigures, startHero, startOpenLabel } from "@/lib/shell/start";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { residents } from "@/lib/haushalt/residents";
import "@/components/deintag/entry.css";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute“: drei klare Blöcke – Heute, Haus, Familie. Jeder Block
 * hat genau eine Zustandszeile und genau eine Aktion. Heute steht vorn und
 * trägt das Licht; der wichtigste Punkt ist in zwei Sekunden lesbar.
 */
export default async function TodayStartPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) {
    const params = await searchParams;
    return <Welcome message={loginMessageForError(params.fehler)} />;
  }
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  const dayKey = todayKey();
  const { input, snapshot } = await loadStartData(viewer);
  const hero = startHero(input);
  const items = navFor(viewer.role);

  const tasks = buildTaskViews(snapshot);
  const people = residents(snapshot.people);
  const wahrheit = buildWahrheit({
    people,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  // Offene Aufgaben, offene Punkte und Wochenpunkte kommen aus derselben Wahrheit.
  const figures = startFigures({
    people,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  const topName =
    wahrheit.people.find((person) => person.personId === wahrheit.topId)?.name ?? null;
  const blocks = buildStartBlocks({
    hero,
    openLabel: startOpenLabel(figures),
    weekPoints: figures.weekPoints,
    topName,
  });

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

        <TvLiveBanner autoOpen />

        <section className="homeblocks" aria-label="Heute, Haus, Familie">
          {blocks.map((block) => (
            <article key={block.id} className={`homeblock homeblock--${block.id}`}>
              <h2 className="homeblock__title">{block.title}</h2>
              <p className="homeblock__state">{block.state}</p>
              <Link className="homeblock__action" href={block.href}>
                <span>{block.actionLabel}</span>
                <span className="homeblock__arrow" aria-hidden>
                  ›
                </span>
              </Link>
            </article>
          ))}
        </section>

        <BottomNav items={items} activeHref="/" />
      </main>
    </AreaSwipe>
  );
}
