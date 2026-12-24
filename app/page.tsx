import Link from "next/link";
import { redirect } from "next/navigation";
import AreaSwipe from "@/components/shell/AreaSwipe";
import BottomNav from "@/components/shell/BottomNav";
import DesktopRail from "@/components/shell/DesktopRail";
import TvLiveBanner from "@/components/tv/TvLiveBanner";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import StartHouse from "@/components/start/StartHouse";
import QuickTaskPanel from "@/components/haushalt/QuickTaskPanel";
import { loadQuickTaskPanel } from "@/lib/quickTask";
import { BrandLockup } from "@/components/brand";
import { canSeeTasks } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { loginMessageForError } from "@/lib/login/messages";
import { todayKey, weekdayShort } from "@/lib/date";
import { navFor, primaryNav } from "@/lib/shell/nav";
import { loadStartData } from "@/lib/shell/start-data";
import { startFigures, startHero, startOpenLabel } from "@/lib/shell/start";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { residents } from "@/lib/haushalt/residents";
import { buildHaus3dView } from "@/lib/haus3d/model";
import "@/components/deintag/entry.css";
import "./handy-welle5.css";

export const dynamic = "force-dynamic";

/**
 * Start „Zu Hause“: das Haus als erster Moment. Dieselbe 3D-Szene wie am TV,
 * sparsam geladen (eine Ebene, ohne Labels), die Familie als kleine Figuren
 * am Haus. Darunter genau zwei ruhige Zeilen: was heute ansteht und was offen
 * ist. Keine Kartenreihe, kein leerer Platz.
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
  const quick = viewer.kind === "family" ? await loadQuickTaskPanel(viewer.personId) : null;
  const hero = startHero(input);
  const items = navFor(viewer.role);
  const canWork = canSeeTasks(viewer);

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
  const openLabel = startOpenLabel(figures);

  // Dieselbe Szene wie am TV (/tv/haus) und unter /haus/3d; für den Start
  // reicht das Erdgeschoss, ohne Geräte-Zustände und ohne Beschriftung.
  const haus3d = buildHaus3dView(snapshot, {
    viewerId: canWork ? viewer.personId : "",
    tvOn: false,
  });
  const groundFloor =
    haus3d.floors.find((floor) => floor.floor === "1") ?? haus3d.floors[0];
  const taskRooms = Array.from(
    new Set(
      haus3d.floors
        .flatMap((floor) => floor.rooms)
        .filter((room) => room.tasksVisible && (room.openCount ?? 0) > 0)
        .sort(
          (a, b) =>
            Number(b.tone === "overdue" || b.openTasks.some((task) => task.overdue)) -
              Number(a.tone === "overdue" || a.openTasks.some((task) => task.overdue)) ||
            (b.openCount ?? 0) - (a.openCount ?? 0),
        )
        .map((room) => room.name),
    ),
  );
  const family = wahrheit.people.map((person) => ({
    id: person.personId,
    name: person.name.split(/\s+/)[0] || person.name,
    points: person.points,
    lead: person.personId === wahrheit.topId,
  }));

  return (
    <AreaSwipe areas={primaryNav(items).map(({ href, label }) => ({ href, label }))}>
      <main className="home start" data-anim="tv">
        <DesktopRail items={items} />

        <header className="home__head start__head">
          <div className="start__headleft">
            <BrandLockup markSize={24} wordHeight={17} wordVariant="light" className="start__brand" />
            <p className="home__date">
              {weekdayShort(dayKey)}, {dayKey.slice(8, 10)}.{dayKey.slice(5, 7)}.{dayKey.slice(0, 4)}
            </p>
            <h1 className="start__title">Zu Hause</h1>
          </div>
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

        {groundFloor ? (
          <StartHouse floor={groundFloor} figures={family} taskRooms={taskRooms} />
        ) : (
          <div className="start__house start__house--empty" aria-label="Haus">
            <p className="startrow__text">Kein Grundriss vorhanden.</p>
          </div>
        )}

        {quick ? <QuickTaskPanel {...quick} returnTo="/" /> : null}

        <section className="start__rows" aria-label="Heute und offen">
          <Link className="startrow" href="/tag">
            <span className="startrow__k">Heute</span>
            <span className="startrow__text">
              {hero.title} · {hero.hint}
            </span>
            <span className="startrow__arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </span>
          </Link>
          <Link className="startrow" href="/haus">
            <span className="startrow__k">Offen</span>
            <span className="startrow__text">{openLabel}</span>
            <span className="startrow__arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </span>
          </Link>
        </section>

        <BottomNav items={items} activeHref="/" />
      </main>
    </AreaSwipe>
  );
}
