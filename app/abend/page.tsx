import { Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { shortTitle } from "@/lib/haushalt/shortTitles";
import DetailPage from "@/components/shell/DetailPage";
import EveningReminderStrip from "@/components/abend/EveningReminderStrip";
import EveningTvButton from "@/components/abend/EveningTvButton";
import { requireHouseholdPage } from "@/lib/auth";
import { now } from "@/lib/clock";
import { formatDate, todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { eveningSentence, eveningStarted } from "@/lib/haushalt/evening";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { getVapidConfig } from "@/lib/push/config";
import { loadSnapshot } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import "./abend.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Abend · HausBoard" };

/**
 * Abend: ab 19:00 die heutigen offenen Aufgaben. Wer nichts offen hat, sieht
 * „Heute ist alles weg.“ und drei Wege weiter. Vor 19:00 derselbe Inhalt mit
 * dem Startsatz. Kein Timer, keine Benachrichtigung.
 */
export default async function EveningPage() {
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const tasks = buildTaskViews(snapshot).filter(
    (task) =>
      task.scope === "SHARED" ||
      task.ownerIds.includes(viewer.personId) ||
      task.assigneeId === viewer.personId,
  );
  // Dieselben Zahlen wie /haus, /woche und der TV – aus einer Quelle.
  const wahrheit = buildWahrheit({
    people: snapshot.people,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  const started = eveningStarted(now());
  const evening = {
    started,
    rows: wahrheit.open.rows,
    openCount: wahrheit.open.count,
    mustCount: wahrheit.open.mustToday,
    points: wahrheit.open.points,
    sentence: eveningSentence(wahrheit.open.count, wahrheit.open.mustToday, started),
  };
  const vapid = await getVapidConfig();
  // Der Abschluss: nichts Pflicht mehr offen. Die Zahlen des Tages kommen aus
  // derselben Wahrheit wie überall.
  const todayPoints = wahrheit.people.reduce((sum, person) => sum + person.today, 0);
  const todayDone = wahrheit.people.reduce((sum, person) => sum + person.doneToday, 0);
  const closed = wahrheit.open.mustToday === 0;
  const closeLine = `${todayPoints} ${todayPoints === 1 ? "Punkt" : "Punkte"} und ${todayDone} ${
    todayDone === 1 ? "Ding" : "Dinge"
  } sind geschafft.${
    wahrheit.open.count > 0
      ? ` ${wahrheit.open.count} freiwillig offen.`
      : " Nichts musste liegen bleiben."
  }`;

  return (
    <DetailPage
      title="Abend"
      context={<p className="stage__day">{evening.openCount} offen</p>}
      nav={navFor(viewer.role)}
      activeHref="/abend"
      back={{ href: "/" }}
      showBack={false}
    >
      <Karte as="section" className="abend" aria-label="Heute Abend">
        {closed ? null : <p className="abend__sentence">{evening.sentence}</p>}

        {closed ? (
          <div className="abend__close">
            <p className="abend__closetitle">
              {evening.openCount === 0 ? "Heute geschafft." : "Das Nötige ist weg."}
            </p>
            <p className="abend__closeline">{closeLine}</p>
            <PrimaerKnopf href="/haus"><Icon name="plus" size={18} /> Noch etwas eintragen</PrimaerKnopf>
          </div>
        ) : evening.openCount === 0 ? (
          <div className="abend__empty">
            <Leer title={evening.points > 0 ? `${evening.points} Punkte sind geschafft.` : "Keine Punkte offen."} symbol="moon" />
            <div className="abend__actions">
              <EveningTvButton
                counts={{ open: evening.openCount, mustToday: evening.mustCount }}
              />
              <SekundaerKnopf href="/woche"><Icon name="week" size={18} /> Morgen planen</SekundaerKnopf>
              <SekundaerKnopf href="/"><Icon name="chevron-left" size={18} /> Zurück</SekundaerKnopf>
            </div>
          </div>
        ) : (
          <ul className="abend__rows">
            {evening.rows.map((row) => (
              <li key={row.id} className={`abendrow${row.overdue ? " is-overdue" : ""}`}>
                <details className="abendrow__more">
                <summary className="abendrow__main">
                <span className="abendrow__title">
                  <Icon name={row.overdue ? "warn" : "moon"} size={18} />
                  <span className="title-full">{row.title}</span>
                  <span className="title-short">{shortTitle(row.id, row.title)}</span>
                </span>
                <span className="abendrow__meta">
                  <span className="abendrow__points">
                    {row.points} {row.points === 1 ? "Punkt" : "Punkte"}
                  </span>
                  <span>{row.areaName}</span>
                  <span>
                    {row.lastCompletedByName
                      ? `zuletzt ${row.lastCompletedByName}${
                          row.lastCompletedOn ? ` · ${formatDate(row.lastCompletedOn)}` : ""
                        }`
                      : "noch nie erledigt"}
                  </span>
                </span>
                </summary>
                <p className="abendrow__full">{row.title}</p>
                </details>
              </li>
            ))}
          </ul>
        )}

        {vapid ? <EveningReminderStrip publicKey={vapid.publicKey} /> : null}
      </Karte>
    </DetailPage>
  );
}
