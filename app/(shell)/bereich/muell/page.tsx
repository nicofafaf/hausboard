import AreaPage from "@/components/shell/AreaPage";
import { requireFamily } from "@/lib/auth";
import { addDays, formatDate, todayKey } from "@/lib/date";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
} from "@/lib/repo";
import { buildWasteView } from "@/lib/haushalt/waste";
import { markWastePutOutAction } from "@/lib/haushalt/wasteActions";
import { wasteCards, wasteFollowUps, wasteLead, wastePutOut } from "@/lib/shell/waste";

export const dynamic = "force-dynamic";

export const metadata = { title: "Müll · HausBoard" };

/**
 * Müll als Konsolen-Bereich: der nächste echte Termin groß, der Abend-vorher-
 * Hinweis nur wenn er zutrifft, danach die folgenden Termine und die Tonnen.
 */
export default async function WasteAreaPage() {
  await requireFamily();
  const dayKey = todayKey();
  const view = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );

  const lead = wasteLead(view);
  const follow = wasteFollowUps(view);
  const putOut = wastePutOut(view);

  return (
    <AreaPage
      content={{
        title: "Müll",
        sentence:
          "Welche Tonne als Nächstes an die Straße muss, was danach kommt und wer sie rausstellt.",
        cards: wasteCards(view, dayKey),
        action: {
          label: putOut ? `Rausgestellt: ${putOut.label}` : "Alle Termine öffnen",
          hint: putOut
            ? `${formatDate(putOut.date)} · ein Klick`
            : "Müllplan mit Kalender und Terminen",
          href: "/muell",
        },
      }}
      stage={
        <div className="waste">
          {lead ? (
            <div className="waste__lead">
              <p className="waste__lead-label">{lead.labels}</p>
              <p className="waste__lead-when">
                {lead.when} <span>{lead.day}</span>
              </p>
              {lead.tonight ? <p className="waste__tonight">{lead.tonight}</p> : null}
            </div>
          ) : (
            <p className="waste__empty">
              Noch keine Abfuhr gepflegt – im Müllplan kannst du Rhythmus oder echte Termine
              eintragen.
            </p>
          )}

          {follow.length > 0 ? (
            <ul className="waste__list" aria-label="Folgende Termine">
              {follow.map((line) => (
                <li key={line.date} className="waste__line">
                  <span className="waste__line-day">{line.day}</span>
                  <span className="waste__line-labels">{line.labels}</span>
                  <span className="waste__line-when">{line.when}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      }
      action={
        putOut ? (
          <form action={markWastePutOutAction} className="areapage__form">
            <input type="hidden" name="kind" value={putOut.kind} />
            <input type="hidden" name="date" value={putOut.date} />
            <button type="submit" className="areapage__action">
              Rausgestellt: {putOut.label}
              <small>{formatDate(putOut.date)} · ein Klick · freiwillig, ohne Punkte</small>
            </button>
          </form>
        ) : undefined
      }
    />
  );
}
