import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { pendingSinceLabel } from "@/lib/haushalt/confirm";
import { confirmTaskAction, rejectTaskAction } from "@/lib/haushalt/actions";
import { listNotices, listPendingConfirmations, settlePendingCompletions } from "@/lib/repo";

export const dynamic = "force-dynamic";

export const metadata = { title: "Bestätigen · HausBoard" };

/** Was andere fertig gemeldet haben – eine ruhige Liste, keine Kontrolle. */
export default async function ConfirmPage() {
  const viewer = await requireHouseholdPage();
  await settlePendingCompletions();
  const [rows, notices] = await Promise.all([
    listPendingConfirmations(viewer.personId),
    listNotices(4),
  ]);
  const now = Date.now();

  return (
    <DetailPage
      title="Bestätigen"
      context={
        <p className="stage__day">
          {rows.length === 1 ? "1 wartet" : `${rows.length} warten`}
        </p>
      }
      nav={AREA_NAV}
      activeHref="/bestaetigen"
      back={{ href: "/" }}
      action={<Link href="/heute">Heute</Link>}
    >
      <section className="hero">
        <p className="eyebrow">Bestätigen</p>
        <h1 className="hero__title">
          {rows.length === 0
            ? "Nichts offen"
            : rows.length === 1
              ? "1 wartet auf dich"
              : `${rows.length} warten auf dich`}
        </h1>
        <p className="hero__meta">
          {rows.length === 0
            ? "Sobald jemand fertig meldet, steht es hier."
            : "Kurz ansehen, dann bestätigen oder mit einem Grund zurückgeben."}
        </p>
      </section>

      {rows.length > 0 ? (
        <section className="panel">
          <ul className="confirm-list">
            {rows.map((row) => (
              <li key={row.id} className="confirm-row">
                <div className="confirm-row__head">
                  <h2 className="confirm-row__title">{row.taskTitle}</h2>
                  <span className="confirm-row__area">{row.areaName}</span>
                </div>
                <p className="confirm-row__meta">
                  {row.guestName ? `Gast ${row.guestName}` : row.personName} ·{" "}
                  {pendingSinceLabel(row.reportedAt, now)}
                  {row.points > 0 ? ` · ${row.points} Punkte` : ""}
                </p>
                <div className="confirm-row__actions">
                  <form action={confirmTaskAction} className="inline">
                    <input type="hidden" name="completionId" value={row.id} />
                    <button type="submit" className="btn">
                      Bestätigen
                    </button>
                  </form>
                  <details className="confirm-reject">
                    <summary>Zurückweisen</summary>
                    <form action={rejectTaskAction} className="confirm-reject__form">
                      <input type="hidden" name="completionId" value={row.id} />
                      <label className="shop__field">
                        <span>Was fehlt noch?</span>
                        <input
                          type="text"
                          name="reason"
                          maxLength={120}
                          required
                          placeholder="z. B. Flecken noch da"
                          className="shop__input"
                        />
                      </label>
                      <button type="submit" className="btn btn--quiet">
                        Zurückgeben
                      </button>
                    </form>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {notices.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Kurz notiert</h2>
          </div>
          <ul className="notice-list">
            {notices.map((notice) => (
              <li key={notice.id}>{notice.text}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </DetailPage>
  );
}
