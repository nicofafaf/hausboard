import type { ReactNode } from "react";
import DishArt from "@/components/packs/DishArt";
import Haus3dTv from "@/components/haus3d/Haus3dTv";
import TvBuehne from "@/components/tv/TvBuehne";
import TvHouseStage from "@/components/tv/TvHouseStage";
import TvPauseClock from "@/components/tv/TvPauseClock";
import { now } from "@/lib/clock";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { getRoom, runningRooms } from "@/lib/games/runtime";
import { GAMES } from "@/lib/games/types";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildHaus3dView } from "@/lib/haus3d/model";
import { buildTvHouseView, stageDateLabel, tvHaushaltStamp } from "@/lib/haushalt/tvEvening";
import { dishLook } from "@/lib/packs/teller";
import { loadStartData } from "@/lib/shell/start-data";
import { startHero, weekdayName } from "@/lib/shell/start";
import { effectiveSound } from "@/lib/sound/tones";
import { readTvStage, type TvStage } from "@/lib/tv/buehne";
import { readCloseMark } from "@/lib/tv/closeMark";
import "./haus3d-tv.css";

export const dynamic = "force-dynamic";

/** Eine Bühne: oben der Bereich, in der Mitte der eine Inhalt, unten der Hinweis. */
function Stage({
  kicker,
  hint,
  children,
}: {
  kicker: string;
  hint: string | null;
  children: ReactNode;
}) {
  return (
    <section className="tvb__view">
      <p className="tvb__kicker">{kicker}</p>
      <div className="tvb__main">{children}</div>
      <p className="tvb__hint">{hint ?? "\u00a0"}</p>
    </section>
  );
}

/**
 * Die TV-Bühne: immer nur eine Sache im Licht. Das Handy setzt den Zustand,
 * der TV liest ihn alle 250 ms und blendet jeden Wechsel 700 ms lang ein.
 */
export default async function TvBuehnePage() {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;

  const dayKey = todayKey();
  const { input, snapshot, mealPack } = await loadStartData(viewer);
  const state = await readTvStage();
  const hero = startHero(input);

  // Essen: das Gericht von heute, sonst das erste aufgedeckte der Woche.
  const dayIndex = (new Date(`${dayKey}T00:00:00Z`).getUTCDay() + 6) % 7;
  const revealed = mealPack
    ? mealPack.cards.filter((card) => card.drawIndex < mealPack.revealedCount)
    : [];
  const dish = revealed.find((card) => card.dayIndex === dayIndex) ?? revealed[0] ?? null;
  const look = dish
    ? dishLook({
        id: dish.recipe.id,
        name: dish.recipe.name,
        group: dish.recipe.group,
        tags: dish.recipe.tags,
      })
    : null;

  // Haushalt: dieselbe Zählung wie /abend, drei Personen und fünf Aufgaben.
  const tasks = buildTaskViews(snapshot);
  // Am TV private Bereiche ohne Zahlen; der Fernseher läuft in diesem Moment.
  const haus3d = buildHaus3dView(snapshot, { viewerId: "", tvOn: true });
  const closeMark = await readCloseMark();
  const house = buildTvHouseView({
    tasks,
    people: snapshot.people,
    completions: snapshot.completions,
    dayKey,
    now: now(),
    closeMark,
  });

  // Spiele: laufende Partie und wer dran ist.
  const running = runningRooms()[0] ?? null;
  const room = running ? getRoom(running.code) : null;
  const turn =
    room && room.game === "familieparty" ? (room.players[room.turnIndex]?.name ?? null) : null;

  const views: Record<TvStage, ReactNode> = {
    uebersicht: (
      <Stage kicker="Übersicht" hint="Alles auf einem Bild">
        <h1 className="tvb__title">Übersicht</h1>
      </Stage>
    ),
    heute: (
      <Stage kicker="Heute" hint={hero.hint}>
        <h1 className="tvb__title">{hero.title}</h1>
      </Stage>
    ),
    essen: (
      <Stage
        kicker="Essen"
        hint={dish ? `${weekdayName(dayKey)} · ${dish.recipe.group}` : "Noch kein Gericht aufgedeckt"}
      >
        {dish && look ? (
          <div className="tvb__dish">
            <DishArt look={look} className="tvb__art" title={dish.recipe.name} />
            <h1 className="tvb__title tvb__title--dish">{dish.recipe.name}</h1>
          </div>
        ) : (
          <h1 className="tvb__title">Wochenpack</h1>
        )}
      </Stage>
    ),
    haus3d: <Haus3dTv view={haus3d} />,
    haushalt: (
      <TvHouseStage
        view={house}
        dateLabel={stageDateLabel(dayKey)}
        dayKey={dayKey}
        stamp={tvHaushaltStamp(house)}
        sound={viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false}
      />
    ),
    spiele: (
      <Stage
        kicker="Spiele"
        hint={
          running
            ? `Runde ${running.round} von ${running.totalRounds}${turn ? ` · ${turn} ist dran` : ""}`
            : "Alle Spiele bereit"
        }
      >
        <h1 className="tvb__title">{running ? GAMES[running.game].title : "Keine Partie"}</h1>
      </Stage>
    ),
    pause: (
      <Stage kicker="Pause" hint="Pause">
        <TvPauseClock />
      </Stage>
    ),
  };

  const sound = viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false;
  return <TvBuehne initial={state.stage} initialAt={state.updatedAt} views={views} sound={sound} />;
}
