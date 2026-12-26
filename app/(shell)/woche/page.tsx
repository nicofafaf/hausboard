import { Aufgabenzeile, Erfolg, Fortschritt, Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import WeekTv from "@/components/week/WeekTv";
import WeekViewSwitch from "@/components/week/WeekViewSwitch";
import WeekMeals from "@/components/wochenpack/WeekMeals";
import WeekReviewPanel from "@/components/week/WeekReviewPanel";
import { AREA_NAV } from "@/lib/shell/nav";
import { buildTaskViews, buildWeekView } from "@/lib/haushalt/board";
import { buildFourWeeks, buildWeekReview } from "@/lib/haushalt/weekReview";
import { addDays, endOfIsoWeek, startOfIsoWeek, todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { buildLoadBalance } from "@/lib/load";
import { buildWeekRanking, winnerNames } from "@/lib/haushalt/weekRanking";
import {
  listJokersBetween,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  countPushSubscriptions,
  loadHistoryEntries,
  loadSnapshot,
} from "@/lib/repo";
import { getWeekPack } from "@/lib/wochenpack/store";
import "../../wochenpack.css";
import "./woche.css";
import { wastePickupsBetween } from "@/lib/haushalt/waste";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { requireHouseholdPage } from "@/lib/auth";
import { rotationState } from "@/lib/haushalt/rotation";
import { deviceRotationForWeek } from "@/lib/haushalt/deviceRotation";
import DeviceRotation from "@/components/haushalt/DeviceRotation";
import { residents } from "@/lib/haushalt/residents";
import WochenzugPanel from "@/components/zug/WochenzugPanel";
import { buildZugView, drawAssigneeMap } from "@/lib/zug/view";
import { readWeekDrawState } from "@/lib/zug/server";

export const dynamic = "force-dynamic";

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ zutaten?: string }>;
}) {
  const viewer = await requireHouseholdPage();
  const viewerId = viewer.personId;
  const params = await searchParams;
  const dayKey = todayKey();
  const mealPack = await getWeekPack(weekKeyOf(dayKey));
  const pushCount = await countPushSubscriptions(viewerId);
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const weekKey = weekKeyOf(dayKey);
  const drawState = await readWeekDrawState(weekKey);
  const drawAssignees = drawAssigneeMap(drawState.record);
  const view = buildWeekView(snapshot, drawAssignees);
  const people = residents(snapshot.people);
  const zugView = buildZugView({
    dayKey,
    people: snapshot.people,
    draw: drawState.record,
    runsUsed: drawState.runsUsed,
  });
  const entries = await loadHistoryEntries({
    personId: null,
    from: addDays(startOfIsoWeek(dayKey), -27),
    viewerId,
    limit: 2000,
  });
  const review = buildWeekReview(entries, people, buildTaskViews(snapshot, drawAssignees), dayKey);
  const fourWeeks = buildFourWeeks(entries, people, dayKey);
  const balance = buildLoadBalance(entries, people, dayKey);
  const weekStart = startOfIsoWeek(dayKey);
  const weekEnd = endOfIsoWeek(dayKey);
  const ranking = buildWeekRanking(
    people,
    snapshot.completions,
    await listJokersBetween(weekStart, weekEnd),
    dayKey,
  );
  const noWeekPoints = ranking.rows.every((row) => row.points === 0 && row.done === 0);
  const wasteWeek = wastePickupsBetween(
    await listWasteSchedules(),
    weekStart,
    weekEnd,
    dayKey,
    await listWasteConfirmations(weekStart, weekEnd),
    await listWasteExceptions(),
  );

  const rotation = rotationState(dayKey, snapshot.people, snapshot.pauses);
  const deviceRotation = deviceRotationForWeek(dayKey);

  const normal = (
    <DetailPage
      title="Woche"
      icon="week"
      context={<p className="stage__day">{view.rangeLabel}</p>}
      nav={AREA_NAV}
      activeHref="/woche"
      back={{ href: "/" }}
      bg="/art/keyart/start/woche-detail.jpg"
      bgPosition="66% center"
    >
      <Karte as="section" className="weekwin">
        <p className="eyebrow">Woche {ranking.weekKey}</p>
        <h1 className="weekwin__name"><Icon name="week" size={28} /> {noWeekPoints ? "Noch keine Punkte" : winnerNames(ranking.winners)}</h1>
        {noWeekPoints ? (
          <p className="weekwin__meta">Diese Woche ist noch nichts erledigt. Erledige eine Aufgabe, dann erscheinen hier Punkte.</p>
        ) : (
          <div className="weekwin__meta weekwin__stats">
            <Zahlenanzeige value={ranking.winners[0]?.points ?? 0} unit="Punkte" size="mobile" className="weekwin__zahl" />
            <span>{ranking.winners[0]?.done ?? 0} erledigt{ranking.tie ? " · Gleichstand" : ""}</span>
          </div>
        )}
        <Fortschritt
          value={view.totalDone}
          max={Math.max(1, view.totalDone + view.totalOpen)}
          label={`Wochenfortschritt: ${view.totalDone} von ${view.totalDone + view.totalOpen} Aufgaben erledigt`}
          className="weekwin__progress"
        />
        <p className="weekwin__rotation">
          Diese Woche dran: {rotation.assignee?.name ?? "niemand"}
          {rotation.assignee && rotation.nominal && rotation.assignee.id !== rotation.nominal.id
            ? ` (vertritt ${rotation.nominal.name})`
            : ""}
        </p>
        {noWeekPoints ? null : (
          <ol className="weekrank">
            {ranking.rows.map((row, index) => (
              <li
                key={row.personId}
                className={row.points === ranking.winners[0]?.points && row.points > 0 ? "weekrank__row is-leading" : "weekrank__row"}
              >
                <span className="weekrank__place">{index + 1}</span>
                <span className="weekrank__name">{row.name}</span>
                <span className="weekrank__points"><Zahlenanzeige value={row.points} unit="Punkte" size="mobile" /></span>
                <span className="weekrank__meta">
                  {row.done} erledigt · {row.confirmed} bestätigt
                  {row.jokers > 0 ? ` · ${row.jokers === 1 ? "1 Joker" : `${row.jokers} Joker`}` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Karte>

      <DeviceRotation rotation={deviceRotation} />

      <WochenzugPanel view={zugView} />

      {params.zutaten ? (
        <Erfolg
          title={`${params.zutaten} Zutaten in die Einkaufsliste.`}
          action={<SekundaerKnopf href="/einkauf">Ansehen</SekundaerKnopf>}
        />
      ) : null}

      {pushCount === 0 ? (
        <Leer
          title="Kein Push eingerichtet."
          text="Richte Push in den Einstellungen ein, wenn du erinnert werden willst."
          action={<SekundaerKnopf href="/einstellungen">Einstellungen</SekundaerKnopf>}
          symbol="bell"
        />
      ) : null}

      <section className="weekplan" aria-labelledby="weekplan-title">
        <header className="weekplan__head">
          <h2 className="weekplan__title" id="weekplan-title"><Icon name="calendar" size={22} /> Wochenplan</h2>
          <span className="weekplan__meta">
            {view.totalOpen} offen · {view.totalDone} erledigt
          </span>
        </header>
        {view.groups.map((group) => (
          <Karte as="section" key={group.key} className="weekplan__group">
            <header className="weekplan__grouphead">
              <h3>{group.label}</h3>
              <span>
                {group.openCount} offen · {group.openPoints} Punkte offen · {group.doneCount} erledigt
              </span>
            </header>
            {group.tasks.length === 0 ? (
              <Leer
                title="Keine Aufgaben in dieser Gruppe."
                text="In dieser Gruppe ist für den Zeitraum nichts geplant."
                symbol="list"
              />
            ) : (
              <ul className="weekplan__list">
                {group.tasks.map((task) => (
                  <li key={task.id}>
                    <Link href={`/haus/${task.areaId}`} className="weekplan__row">
                      <Aufgabenzeile
                        title={task.title}
                        meta={`${task.areaName} · ${task.points} ${task.points === 1 ? "Punkt" : "Punkte"}`}
                        status={task.completedInPeriod ? "erledigt" : task.overdue ? "ueberfaellig" : "offen"}
                        action={<Icon name="chevron-right" size={18} />}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Karte>
        ))}
      </section>

      {mealPack?.lockedAt ? (
        <WeekMeals pack={mealPack} />
      ) : (
        <Karte as="section" className="wmeals">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="plate" size={20} /> Essen diese Woche</h2>
            <Link className="review__label" href="/woche/pack">
              {mealPack ? "Pack festlegen" : "Wochenpack öffnen"}
            </Link>
          </div>
          <Leer
            title={mealPack ? "Das Pack liegt bereit." : "Noch kein Essen im Wochenpack."}
            text={
              mealPack
                ? "Leg das Pack fest, dann erscheinen hier die Gerichte für die Woche."
                : "Zieh ein Wochenpack für diese Woche oder leg die Gerichte selbst fest."
            }
            symbol="plate"
            action={
              <PrimaerKnopf href="/woche/pack">
                {mealPack ? "Pack festlegen" : "Wochenpack öffnen"}
              </PrimaerKnopf>
            }
          />
        </Karte>
      )}

      {wasteWeek.length > 0 ? (
        <Karte as="section" className="waste-weekbar">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="trash" size={20} /> Müll diese Woche</h2>
            <span className="review__label">
              {wasteWeek.length === 1 ? "1 Termin" : `${wasteWeek.length} Termine`}
            </span>
          </div>
          <ul className="waste-weekbar__list">
            {wasteWeek.map((pickup) => (
              <li
                key={`${pickup.kind}-${pickup.date}`}
                className={`waste-tone--${pickup.tone}${
                  pickup.date === dayKey || pickup.daysUntil === 1 ? " is-soon" : ""
                }`}
              >
                <span className="waste-weekbar__day">
                  {weekdayShort(pickup.date)} {pickup.date.slice(8, 10)}.
                </span>
                <span className="waste-badge">{pickup.label}</span>
                {pickup.movedFrom ? (
                  <span className="waste-weekbar__note">verschoben</span>
                ) : null}
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {balance.totalCount > 0 ? (
        <Karte as="section" className="load">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="trophy" size={20} /> Gemeinsame Last</h2>
            <span className="review__label">letzte {balance.weeks} Wochen</span>
          </div>
          <p className="review__message">{balance.message}</p>
          <ul className="load__list">
            {balance.people.map((person) => (
              <li key={person.personId} className="load__row">
                <div className="load__head">
                  <span>{person.name}</span>
                  <span className="load__meta">
                    {person.count} erledigt{person.points > 0 ? ` · ${person.points} Punkte` : ""}
                  </span>
                </div>
                <Fortschritt value={Math.round(person.share * 100)} label={person.name} />
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      <WeekReviewPanel review={review} weeks={fourWeeks} />

      <p className="weekplan__more">
        <SekundaerKnopf href="/verlauf">Rückblick öffnen</SekundaerKnopf>
      </p>
    </DetailPage>
  );

  const tv = (
    <WeekTv
      bg="/art/keyart/start/woche-detail.jpg"
      bgPosition="66% center"
      view={{
        rangeLabel: view.rangeLabel,
        winner: winnerNames(ranking.winners),
        headline: noWeekPoints
          ? null
          : `${ranking.winners[0]?.points ?? 0} Punkte · ${ranking.winners[0]?.done ?? 0} erledigt${
              ranking.tie ? " · Gleichstand" : ""
            }`,
        meal: mealPack
          ? mealPack.lockedAt
            ? "Festgelegt."
            : `${mealPack.revealedCount} von ${mealPack.cards.length} Gerichten.`
          : "Noch kein Pack gezogen.",
        ranking: ranking.rows.map((row) => ({
          personId: row.personId,
          name: row.name,
          points: row.points,
          done: row.done,
          confirmed: row.confirmed,
          jokers: row.jokers,
        })),
        groups: view.groups.map((group) => ({
          label: group.label,
          openCount: group.openCount,
          doneCount: group.doneCount,
          openPoints: group.openPoints,
        })),
        totalOpen: view.totalOpen,
        totalDone: view.totalDone,
        deviceRotation: {
          weekNumber: deviceRotation.weekNumber,
          entries: deviceRotation.entries.map((entry) => ({
            dutyId: entry.dutyId,
            dutyName: entry.dutyName,
            personName: entry.personName,
          })),
          free: deviceRotation.free.personName,
        },
        waste: wasteWeek.map((pickup) => ({
          date: pickup.date,
          day: weekdayShort(pickup.date),
          label: pickup.label,
        })),
        balance: {
          message: balance.message,
          weeks: balance.weeks,
          people: balance.people.map((person) => ({
            personId: person.personId,
            name: person.name,
            count: person.count,
            share: person.share,
          })),
        },
        zug: {
          weekNumber: zugView.weekNumber,
          drawId: zugView.drawId,
          run: zugView.run,
          people: zugView.people.map((person) => ({
            personId: person.personId,
            name: person.name,
            points: person.points,
            duty: person.duty,
            hasDuty: person.hasDuty,
            tasks: person.tasks.map((task) => ({
              taskId: task.taskId,
              title: task.title,
              points: task.points,
              scope: task.scope,
            })),
          })),
        },
      }}
    />
  );

  return <WeekViewSwitch normal={normal} tv={tv} />;
}
