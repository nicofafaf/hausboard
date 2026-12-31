import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";
import HistoryFilters from "@/components/HistoryFilters";
import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { undoCompletionByIdAction } from "@/lib/haushalt/actions";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import {
  buildHistory,
  completionsLabel,
  parseHistoryRange,
  pointsLabel,
  rangeStart,
} from "@/lib/haushalt/history";
import { listPeople, loadHistoryEntries } from "@/lib/repo";
import { loadFamilyPartyHistory, partyHistoryDate } from "@/lib/familieparty/history";
import { duelResultText } from "@/lib/wochenpack/duel";
import { duelsForPerson } from "@/lib/wochenpack/duelStore";
import { AREA_NAV } from "@/lib/shell/nav";
import type { PersonRecord } from "@/lib/types";
import { residents } from "@/lib/haushalt/residents";
import "./verlauf.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Verlauf · HausBoard" };

/**
 * Verlauf als ruhige Zeitachse: Heute oben, darunter die Tage. Jede Zeile
 * nennt Aufgabe, Raum, Person und Punkte. Wer nichts beigetragen hat, bekommt
 * kein leeres Kästchen.
 */
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; range?: string }>;
}) {
  const params = await searchParams;
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();

  const people: PersonRecord[] = residents(
    (await listPeople()).map((person) => ({
      id: person.id,
      name: person.name,
      role: person.role,
      rotationOrder: person.rotationOrder,
      active: person.active,
    })),
  );

  const range = parseHistoryRange(params.range);
  const personId =
    params.person && people.some((person) => person.id === params.person)
      ? params.person
      : null;

  const from = rangeStart(dayKey, range);
  const [entries, duels, parties] = await Promise.all([
    loadHistoryEntries({
      personId,
      from,
      viewerId: viewer.personId,
    }),
    duelsForPerson({ personId, from: from ?? "2000-01-01", to: dayKey }),
    loadFamilyPartyHistory({ personId, from, to: dayKey }),
  ]);
  const view = buildHistory(entries, people, dayKey, { personId, range });
  const finishedDuels = duels.filter((duel) => duel.status === "done");

  return (
    <DetailPage
      title="Verlauf"
      context={<p className="stage__day">{view.periodLabel}</p>}
      nav={AREA_NAV}
      activeHref="/verlauf"
      back={{ href: "/" }}
      action={<Link href="/woche">Woche</Link>}
    >
      <header className="verlauf__head">
        <h1 className="verlauf__title"><Icon name="book" size={28} /> Wer hat was erledigt</h1>
        <p className="verlauf__meta">
          {completionsLabel(view.totalCount)} · {pointsLabel(view.totalPoints)} ·{" "}
          {view.periodLabel}
        </p>
      </header>

      <div className="verlauf__filters">
        <HistoryFilters people={people} personId={personId} range={range} />
      </div>

      {parties.length > 0 ? (
        <Karte as="section" aria-label="FamilieParty">
          <div className="verlauf__parties-head">
            <h2><Icon name="trophy" size={20} /> FamilieParty</h2>
            <SekundaerKnopf href="/familieparty">Zur Partie</SekundaerKnopf>
          </div>
          <ul>
            {parties.map((party) => (
              <li key={party.id}>
                <time className="verlauf__party-date" dateTime={party.playedAt.toISOString()}>
                  {partyHistoryDate(party.playedAt)}
                </time>
                <div className="verlauf__party-main">
                  <p>{party.winnerName} gewinnt</p>
                  <span>
                    {party.rounds} Runden ·{" "}
                    {party.rows.map((player) => `${player.name} ${player.coins}`).join(" · ")}
                  </span>
                </div>
                <strong className="verlauf__party-result">{party.winnerCoins} Taler</strong>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      <Karte as="section" aria-label="Rekordbuch und Ruhmesregal">
        <div className="verlauf__parties-head">
          <h2><Icon name="trophy" size={20} /> Ruhmesregal</h2>
          <SekundaerKnopf href="/spiele/ehren">Öffnen</SekundaerKnopf>
        </div>
        <p className="verlauf__meta">Auszeichnungen, Missionen, Titel und Bestwerte je Person mit Datum.</p>
      </Karte>

      {finishedDuels.length > 0 ? (
        <Karte as="section" aria-label="Koch-Duelle">
          <div className="verlauf__duels-head">
            <h2><Icon name="plate" size={20} /> Koch-Duelle</h2>
            <SekundaerKnopf href="/essen/duell">Zum Duell</SekundaerKnopf>
          </div>
          <ul>
            {finishedDuels.map((duel) => (
              <li key={duel.id}>
                <span className="verlauf__duel-date">
                  {new Date(duel.createdAt).toLocaleDateString("de-DE", {
                    day: "2-digit",
                    month: "2-digit",
                  })}
                </span>
                <div className="verlauf__duel-main">
                  <p>
                    {duel.playerAName} gegen {duel.playerBName}
                  </p>
                  <span>
                    {duel.cardA?.name} · {duel.cardB?.name}
                  </span>
                </div>
                <strong className="verlauf__duel-result">
                  {duelResultText({
                    outcome: duel.outcome,
                    playerAName: duel.playerAName,
                    playerBName: duel.playerBName,
                  })}
                </strong>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {view.days.length === 0 && finishedDuels.length === 0 && parties.length === 0 ? (
        <Leer
          title="Keine Erledigungen in diesem Zeitraum."
          text="Hier wurde noch nichts abgehakt. Wähle einen anderen Zeitraum oder erledige eine Aufgabe – dann erscheint sie hier."
          symbol="clock"
        />
      ) : view.days.length === 0 ? null : (
        <ol className="verlauf__days">
          {view.days.map((day) => (
            <li key={day.dayKey} className="verlauf__day">
              <h2 className="verlauf__date">{day.label}</h2>
              <ul className="verlauf__entries">
                {day.rows.map((row) => (
                  <li key={row.id} className="verlauf__entry">
                    <div className="verlauf__main">
                      <p className="verlauf__task">{row.taskTitle}</p>
                      <p className="verlauf__detail">
                        {row.areaName} · {row.guestName ? `Gast ${row.guestName}` : row.personName}
                        {row.source === "GUEST" ? "" : ` · ${row.sourceLabel}`}
                        {row.timeLabel ? ` · ${row.timeLabel} Uhr` : ""}
                      </p>
                    </div>
                    <div className="verlauf__side">
                      <span className="verlauf__points">{pointsLabel(row.points)}</span>
                      {row.canUndo ? (
                        <form action={undoCompletionByIdAction} className="verlauf__undo">
                          <input type="hidden" name="completionId" value={row.id} />
                          <SekundaerKnopf type="submit" className="verlauf__undo-btn">
                            <Icon name="refresh" size={16} /> Rückgängig
                          </SekundaerKnopf>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </DetailPage>
  );
}
