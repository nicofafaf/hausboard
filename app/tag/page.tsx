import type { Metadata } from "next";
import HandyPage from "@/components/start/HandyPage";
import TagHeute from "@/components/deintag/TagHeute";
import { canSeeTasks, isAdmin } from "@/lib/access";
import { requireHouseholdPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKey, weekKeyOf } from "@/lib/date";
import { buildDeinTagView } from "@/lib/deintag/tag";
import { settlePendingCompletions, loadSnapshot } from "@/lib/repo";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { loadMuellKarte } from "@/lib/muell/store";
import { drawAssigneeMap } from "@/lib/zug/view";
import { readWeekDrawState } from "@/lib/zug/server";
import { effectiveSound } from "@/lib/sound/tones";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dein Tag · HausBoard" };

/**
 * „Dein Tag“ im Aufbau der neuen Handy-Seiten: vollflächige Keyart, Kopf mit
 * Wortzeichen und Uhr, Datum in Messing, großer Titel, Messingstrich, ein
 * Satz Status (Gruß und offene Aufgaben), ruhiges Feld mit Wochenpunkten und
 * Talern. Darunter die heute fälligen eigenen Aufgaben mit Goldfokus und
 * „Erledigt“-Fläche, dazu Rotation (Gerät diese Woche) und der nächste
 * Mülltermin. Unten Zurück und Start.
 */
export default async function DeinTagPage() {
  const { s } = await serverS();
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  await settlePendingCompletions();

  const [snapshot, drawState, muell, account] = await Promise.all([
    loadSnapshot(dayKey),
    readWeekDrawState(weekKeyOf(dayKey)),
    loadMuellKarte(dayKey),
    prisma.talerAccount.findUnique({ where: { id: "haushalt" }, select: { balance: true } }),
  ]);
  const drawAssignees = drawAssigneeMap(drawState.record);

  const view = buildDeinTagView({
    snapshot,
    viewer: { personId: viewer.personId, name: viewer.name },
    dayKey,
    drawAssignees,
    talerBalance: account?.balance ?? 0,
    muell,
  });
  const canEdit = isAdmin(viewer);
  const canWork = canSeeTasks(viewer);
  const sound = effectiveSound(viewer.soundOn, viewer.role);

  const openToday = view.today.length;
  const status =
    openToday === 0
      ? view.doneToday.length > 0
        ? s("Hallo {name}. Heute ist alles erledigt.", { name: view.firstName })
        : s("Hallo {name}. Heute ist nichts offen.", { name: view.firstName })
      : openToday === 1
        ? s("Hallo {name}. Heute ist 1 Aufgabe offen.", { name: view.firstName })
        : s("Hallo {name}. Heute sind {n} Aufgaben offen.", { name: view.firstName, n: openToday });
  const feld = `${view.weekPoints} ${view.weekPoints === 1 ? s("Punkt") : s("Punkte")} · ${view.talerBalance} ${s("Taler")}`;
  const dateLabel = `${s(weekdayLong(dayKey))}, ${shortDate(dayKey)}`;
  const duty = view.duty === "frei" ? s("frei") : view.duty;
  // Müllhinweis aus der bestehenden Ansicht; die Karte bleibt für Admins
  // unverändert erreichbar, der Weg zum Nachtragen steht auf /haus und /muell.
  // W32 P4: Der Müllhinweis ist zusammengesetzt („Heute · Restmüll“). Die
  // Einzelteile übersetzen, sonst bleibt der deutsche Termin stehen.
  const muellText = muell.next
    ? view.muellHint
        .split(/( · | \+ )/)
        .map((teil) => s(teil))
        .join("")
    : muell.configured
      ? s("Keine kommenden Termine")
      : canEdit
        ? s("Keine Termine gepflegt")
        : s("Keine Termine gepflegt");

  return (
    <HandyPage
      seite="tag"
      ariaLabel={s("Dein Tag")}
      titel={s("Dein Tag")}
      dateLabel={dateLabel}
      status={status}
      feld={feld}
      bg="/art/keyart/start/tag-detail.jpg"
      bgPosition="64% center"
    >
      <div className="hstart__stage">
        <TagHeute today={view.today} doneToday={view.doneToday} canWork={canWork} sound={sound} />
        <div className="hpage__zeilen" data-hpage-zeilen>
          <p className="hpage__zeile">
            <span className="hpage__zeilekey">{s("Rotation")}</span>
            <span className="hpage__zeileval">{s("Gerät diese Woche: {x}", { x: duty })}</span>
          </p>
          <p className="hpage__zeile">
            <span className="hpage__zeilekey">{s("Müll")}</span>
            <span className="hpage__zeileval">{muellText}</span>
          </p>
        </div>
      </div>
    </HandyPage>
  );
}
