import { Icon, Karte, Leer } from "@/components/ui/hb";
import DetailPage from "@/components/shell/DetailPage";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { loadHistoryEntries } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import {
  OWN_KIND_LABEL,
  ownEventWhen,
  sortOwnEvents,
  type OwnEvent,
} from "@/lib/meinVerlauf";
import { duelsForPerson } from "@/lib/wochenpack/duelStore";
import { BOXES } from "@/lib/wochenpack/stages";
import { duelResultText } from "@/lib/wochenpack/duel";
import { prisma } from "@/lib/db";
import "./mein-verlauf.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Was ich gemacht habe · HausBoard" };

/** Nur eigene Zeilen, ohne Erklärungstexte. Neueste zuerst. */
export default async function MyHistoryPage() {
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();

  const [ownTasks, confirmations, packs, duels] = await Promise.all([
    loadHistoryEntries({
      personId: viewer.personId,
      from: null,
      viewerId: viewer.personId,
    }),
    prisma.taskCompletion.findMany({
      where: {
        confirmedByPersonId: viewer.personId,
        status: { in: ["CONFIRMED", "AUTO"] },
        confirmedAt: { not: null },
      },
      include: {
        task: { select: { title: true, area: { select: { name: true } } } },
        person: { select: { name: true } },
      },
      orderBy: { confirmedAt: "desc" },
      take: 80,
    }),
    prisma.weekPack.findMany({
      where: { drawnByPersonId: viewer.personId },
      select: {
        id: true,
        boxId: true,
        weekKey: true,
        revealedCount: true,
        openedAt: true,
        lockedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 80,
    }),
    duelsForPerson({ personId: viewer.personId, from: "2000-01-01", to: dayKey }),
  ]);

  const events: OwnEvent[] = [];

  for (const row of ownTasks) {
    events.push({
      id: `task:${row.id}`,
      at: row.createdAt,
      kind: "task",
      title: row.taskTitle,
      detail: `${row.areaName} · ${row.completedOn}`,
      points: row.points,
    });
  }

  for (const row of confirmations) {
    if (!row.confirmedAt) continue;
    events.push({
      id: `confirm:${row.id}`,
      at: row.confirmedAt.toISOString(),
      kind: "confirm",
      title: `Bestätigt: ${row.task.title}`,
      detail: `${row.person.name} · ${row.task.area.name}`,
    });
  }

  for (const pack of packs) {
    const at = pack.openedAt ?? pack.lockedAt ?? pack.createdAt;
    events.push({
      id: `box:${pack.id}`,
      at: at.toISOString(),
      kind: "box",
      title: BOXES.find((box) => box.id === pack.boxId)?.label ?? "Kiste",
      detail: `Woche ${pack.weekKey} · ${pack.revealedCount} Gerichte`,
    });
  }

  for (const duel of duels) {
    events.push({
      id: `duel:${duel.id}`,
      at: duel.finishedAt ?? duel.createdAt,
      kind: "duel",
      title:
        duel.status === "done"
          ? duelResultText({
              outcome: duel.outcome,
              playerAName: duel.playerAName,
              playerBName: duel.playerBName,
            })
          : "Koch-Duell",
      detail: `${duel.playerAName} – ${duel.playerBName} · ${duel.cardA?.name ?? ""} – ${duel.cardB?.name ?? ""}`,
    });
  }

  const timeline = sortOwnEvents(events);

  return (
    <DetailPage
      title="Verlauf"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={AREA_NAV}
      activeHref="/mein-verlauf"
      back={{ href: "/heute", label: "Heute" }}
    >
      <header className="myverlauf__head">
        <h1 className="myverlauf__title"><Icon name="book" size={28} /> Was ich gemacht habe</h1>
        <p className="myverlauf__count">{timeline.length} Einträge</p>
      </header>

      {timeline.length === 0 ? (
        <Leer title="Noch nichts." text="Was du erledigst, erscheint hier." symbol="book" />
      ) : (
        <Karte as="section"><ol className="myverlauf__list">
          {timeline.map((event) => (
            <li key={event.id} className="myverlauf__row">
              <span className={`myverlauf__kind myverlauf__kind--${event.kind}`}>
                <Icon name={event.kind === "box" ? "box" : event.kind === "duel" ? "plate" : event.kind === "confirm" ? "check" : "book"} size={14} variant="small" /> {OWN_KIND_LABEL[event.kind]}
              </span>
              <span className="myverlauf__main">
                <strong>{event.title}</strong>
                <small>{event.detail}</small>
              </span>
              <span className="myverlauf__side">
                {event.points !== undefined ? `${event.points} Punkte` : null}
                <time dateTime={event.at}>{ownEventWhen(event.at)}</time>
              </span>
            </li>
          ))}
        </ol></Karte>
      )}
    </DetailPage>
  );
}
