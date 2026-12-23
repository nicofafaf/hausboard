import type { ReactNode } from "react";
import DishArt from "@/components/packs/DishArt";
import Haus3dTv from "@/components/haus3d/Haus3dTv";
import TvBuehne from "@/components/tv/TvBuehne";
import TvHausStage from "@/components/tv/TvHausStage";
import TvHouseStage from "@/components/tv/TvHouseStage";
import TvPauseClock from "@/components/tv/TvPauseClock";
import TvClock from "@/components/tv/TvClock";
import { Icon, iconForTvTopic } from "@/components/ui/hb";
import { now } from "@/lib/clock";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { addDays, todayKey } from "@/lib/date";
import { getRoom, runningRooms } from "@/lib/games/runtime";
import { GAMES } from "@/lib/games/types";
import { buildHaus3dView } from "@/lib/haus3d/model";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { buildTvHouseView, stageDateLabel, tvHaushaltStamp } from "@/lib/haushalt/tvEvening";
import { buildWasteView, wasteLabelText } from "@/lib/haushalt/waste";
import { dishLook } from "@/lib/packs/teller";
import { listWasteConfirmations, listWasteExceptions, listWasteSchedules } from "@/lib/repo";
import { loadStartData } from "@/lib/shell/start-data";
import { startHero, weekdayName } from "@/lib/shell/start";
import { effectiveSound } from "@/lib/sound/tones";
import { readTvStage, type TvStage } from "@/lib/tv/buehne";
import { TV_EMPTY } from "@/lib/tv/welleF";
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
    <section className="tvb__view tv-card">
      <div className="tvf-stagehead">
        <p className="tvb__kicker"><Icon name={iconForTvTopic(kicker)} size={26} variant="filled" /> {kicker}</p>
        <TvClock />
      </div>
      <div className="tvb__main">{children}</div>
      <p className="tvb__hint">{hint ?? "\u00a0"}</p>
    </section>
  );
}

function pickupWhenLabel(daysUntil: number): string {
  if (daysUntil === 0) return "heute";
  if (daysUntil === 1) return "morgen";
  return `in ${daysUntil} Tagen`;
}

/**
 * Die TV-Bühne: immer nur eine Sache im Licht. Das Handy setzt den Zustand,
 * der TV liest ihn alle 100 ms und blendet jeden Wechsel 700 ms lang ein.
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

  // Haus mit Etagen: derselbe Grundriss wie in /tv, eine Etage groß.
  const tvHouse = buildTvHouse(snapshot);
  const hausHint =
    tvHouse.floors.length > 0
      ? `${tvHouse.floors.length} Etagen · ${tvHouse.openCount} offen`
      : TV_EMPTY.haus;

  // Müll: die nächsten Abholtage aus dem echten Plan.
  const wasteConfirmations = await listWasteConfirmations(
    addDays(dayKey, -7),
    addDays(dayKey, 1),
  );
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    wasteConfirmations,
    await listWasteExceptions(),
  );
  const wasteNext = waste.next;
  const muellTitle = wasteNext
    ? wasteNext.daysUntil === 0
      ? "Heute raus"
      : wasteNext.daysUntil === 1
        ? "Morgen raus"
        : `In ${wasteNext.daysUntil} Tagen raus`
    : "Kein Müllplan";
  const muellHint = wasteNext
    ? `${wasteLabelText(waste.nextPickups)} · ${weekdayName(wasteNext.date)}`
    : TV_EMPTY.buehneMuell;

  // Spiele: laufende Partie und wer dran ist.
  const running = runningRooms()[0] ?? null;
  const room = running ? getRoom(running.code) : null;
  const turn =
    room && room.game === "familieparty" ? (room.players[room.turnIndex]?.name ?? null) : null;
  const spieleHint = running
    ? `Runde ${running.round} von ${running.totalRounds}${turn ? ` · ${turn} ist dran` : ""}`
    : TV_EMPTY.buehneSpiele;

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
        hint={dish ? `${weekdayName(dayKey)} · ${dish.recipe.group}` : TV_EMPTY.buehneEssen}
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
      <Stage kicker="Spiele" hint={spieleHint}>
        <h1 className="tvb__title">{running ? GAMES[running.game].title : "Keine Partie"}</h1>
      </Stage>
    ),
    pause: (
      <Stage kicker="Pause" hint="Weiter mit Pause/Weiter">
        <TvPauseClock />
      </Stage>
    ),
    haus: <TvHausStage house={tvHouse} />,
    zug: (
      <Stage kicker="Wochenzug" hint="Start am Handy unter Zug">
        <h1 className="tvb__title">Wochenzug</h1>
      </Stage>
    ),
    muell: (
      <Stage kicker="Müll" hint={muellHint}>
        <div className="tvb__waste">
          <h1 className="tvb__title">{muellTitle}</h1>
          {waste.upcoming.length > 0 ? (
            <ul className="tvb__list">
              {waste.upcoming.slice(0, 4).map((pickup) => (
                <li key={`${pickup.kind}-${pickup.date}`} className="tvb__listitem">
                  <span className="tvb__bullet" aria-hidden />
                  {pickup.label} · {pickupWhenLabel(pickup.daysUntil)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Stage>
    ),
    // Diese Bereiche haben eigene Seiten; die Bühne gibt sofort dorthin ab.
    kisten: <Stage kicker="Kisten" hint={null}>{null}</Stage>,
    chronik: <Stage kicker="Chronik" hint={null}>{null}</Stage>,
    budget: <Stage kicker="Budget" hint={null}>{null}</Stage>,
    tvmuell: (
      <Stage kicker="Müllkarte" hint="Öffnet die große Müllkarte">
        <h1 className="tvb__title">Müll</h1>
      </Stage>
    ),
    tvsonntag: (
      <Stage kicker="Sonntag" hint="Öffnet das Sonntagsritual">
        <h1 className="tvb__title">Sonntag</h1>
      </Stage>
    ),
  };

  const labels: Record<TvStage, { title: string; hint: string }> = {
    uebersicht: { title: "Übersicht", hint: "Alles auf einem Bild" },
    heute: { title: hero.title, hint: hero.hint },
    essen: {
      title: dish?.recipe.name ?? "Wochenpack",
      hint: dish ? `${weekdayName(dayKey)} · ${dish.recipe.group}` : TV_EMPTY.buehneEssen,
    },
    haushalt: { title: "Haushalt", hint: house.sentence },
    haus3d: { title: "Haus 3D", hint: hausHint },
    spiele: { title: running ? GAMES[running.game].title : "Keine Partie", hint: spieleHint },
    pause: { title: "Pause", hint: "Weiter mit Pause/Weiter" },
    haus: { title: "Haus", hint: hausHint },
    muell: { title: muellTitle, hint: muellHint },
    zug: { title: "Wochenzug", hint: "Start am Handy unter Zug" },
    kisten: { title: "Kistenstaffel", hint: "Kisten am TV" },
    chronik: { title: "Hauschronik", hint: "Chronik am TV" },
    budget: { title: "Budget", hint: "Budget am TV" },
    tvmuell: { title: "Müllkarte", hint: "Öffnet die große Müllkarte" },
    tvsonntag: { title: "Sonntag", hint: "Öffnet das Sonntagsritual" },
  };

  const sound = viewer.kind === "family" ? effectiveSound(viewer.soundOn, viewer.role) : false;
  return (
    <TvBuehne
      initial={state.stage}
      initialAt={state.updatedAt}
      views={views}
      labels={labels}
      sound={sound}
      tvPairing={viewer.role === "TV"}
    />
  );
}
