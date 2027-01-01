import { Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { pendingSinceLabel } from "@/lib/haushalt/confirm";
import { confirmTaskAction, rejectTaskAction } from "@/lib/haushalt/actions";
import { listNotices, listPendingConfirmations, settlePendingCompletions } from "@/lib/repo";
import TauschAnfrage from "@/components/haushalt/TauschAnfrage";
import { ladeOffeneTausche } from "@/lib/haushalt/tauschDaten";

export const dynamic = "force-dynamic";

export const metadata = { title: "Bestätigen · HausBoard" };

/** Was andere fertig gemeldet haben – eine ruhige Liste, keine Kontrolle. */
export default async function ConfirmPage() {
  const viewer = await requireHouseholdPage();
  await settlePendingCompletions();
  const [rows, notices, tausche] = await Promise.all([
    listPendingConfirmations(viewer.personId),
    listNotices(4),
    ladeOffeneTausche(viewer.personId),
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
      action={<Link href="/">Heute</Link>}
    >
      <section className="hero">
        <p className="eyebrow">Bestätigen</p>
        <h1 className="hero__title"><Icon name="check" size={28} />{" "}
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
        <Karte as="section">
          <ul className="confirm-list">
            {rows.map((row) => (
              <li key={row.id} className="confirm-row">
                <div className="confirm-row__head">
                  <h2 className="confirm-row__title"><Icon name="clock" size={18} /> {row.taskTitle}</h2>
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
                    <PrimaerKnopf type="submit">
                      Bestätigen
                    </PrimaerKnopf>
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
                      <SekundaerKnopf type="submit">
                        Zurückgeben
                      </SekundaerKnopf>
                    </form>
                  </details>
                </div>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {rows.length === 0 ? (
        <Leer title="Nichts offen." text="Sobald jemand fertig meldet, steht es hier." symbol="check" />
      ) : null}

      {tausche.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="bell" size={20} /> Tausch</h2>
            <span className="review__label">{tausche.length}</span>
          </div>
          <TauschAnfrage anfragen={tausche} personId={viewer.personId} />
        </Karte>
      ) : null}

      {notices.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="info" size={20} /> Kurz notiert</h2>
          </div>
          <ul className="notice-list">
            {notices.map((notice) => (
              <li key={notice.id}>{notice.text}</li>
            ))}
          </ul>
        </Karte>
      ) : null}
    </DetailPage>
  );
}
