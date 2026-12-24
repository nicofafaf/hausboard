import { Icon, Karte, Zahlenanzeige } from "@/components/ui/hb";
import type { Metadata } from "next";
import Link from "next/link";
import MuellKarte from "@/components/muell/MuellKarte";
import TagTasks from "@/components/deintag/TagTasks";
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
import "./tag.css";
import "../handy-welle5.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dein Tag · HausBoard" };

/**
 * „Dein Tag“: Vorname, Wochenpunkte, Taler, Gerätedienst, die heute fälligen
 * eigenen Aufgaben als kurze Zeilen mit großer Erledigt-Fläche unten rechts,
 * daneben die kompakte Müllkarte. Kurz, ohne Suchen.
 */
export default async function DeinTagPage() {
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  await settlePendingCompletions();

  const snapshot = await loadSnapshot(dayKey);
  const drawState = await readWeekDrawState(weekKeyOf(dayKey));
  const drawAssignees = drawAssigneeMap(drawState.record);
  const [muell, account] = await Promise.all([
    loadMuellKarte(dayKey),
    prisma.talerAccount.findUnique({ where: { id: "haushalt" }, select: { balance: true } }),
  ]);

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

  return (
    <main className="tagpage">
      <header className="tagpage__head">
        <Link className="tagpage__back hb-iconbtn" href="/" aria-label="Zur Startseite">
          <Icon name="chevron-left" size={22} />
        </Link>
        <div className="tagpage__hello">
          <p className="tagpage__date">
            {weekdayLong(dayKey)}, {shortDate(dayKey)}
          </p>
          <h1 className="tagpage__name"><Icon name="sun" size={28} /> Hallo {view.firstName}</h1>
        </div>
      </header>

      {view.sunday ? (
        <Link className="tagpage__sunday" href="/sonntag">
          <span className="tagpage__sundaytext">
            <strong>Sonntagsritual</strong>
            <span>Woche abschließen und Rückblick</span>
          </span>
          <Icon name="chevron-right" size={20} />
        </Link>
      ) : null}

      <ul className="tagpage__stats" aria-label="Dein Stand">
        <li className="tagpage__stat">
          <Zahlenanzeige value={view.weekPoints} label={view.weekPoints === 1 ? "Punkt diese Woche" : "Punkte diese Woche"} />
        </li>
        <li className="tagpage__stat">
          <Zahlenanzeige value={view.talerBalance} label="Taler" />
        </li>
        <li className="tagpage__stat">
          <span className="tagpage__statval tagpage__statval--duty">{view.duty}</span>
          <span className="tagpage__statlabel">Gerät diese Woche</span>
        </li>
      </ul>

      <div className="tagpage__body">
        <Karte as="section" className="tagpage__today" aria-labelledby="tag-today-title">
          <header className="tagpage__sectionhead">
            <h2 className="tagpage__sectiontitle" id="tag-today-title"><Icon name="sun" size={20} /> Heute</h2>
            <span className="tagpage__sectionmeta">
              {view.today.length === 0
                ? view.doneToday.length > 0
                  ? "Erledigt"
                  : "Nichts offen"
                : `${view.today.length} offen`}
            </span>
          </header>
          <TagTasks today={view.today} doneToday={view.doneToday} canWork={canWork} sound={sound} />
        </Karte>

        <aside className="tagpage__side" aria-label="Müll">
          <MuellKarte view={view.muell} canEdit={canEdit} compact />
        </aside>
      </div>
    </main>
  );
}
