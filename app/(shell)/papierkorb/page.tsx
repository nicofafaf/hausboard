import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";
import DetailPage from "@/components/shell/DetailPage";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABEL, type Role } from "@/lib/access";
import { ADMIN_NAV } from "@/lib/shell/nav";
import { restoreFromTrashAction } from "@/lib/trashActions";
import { listTrash, purgeTrash } from "@/lib/trashData";
import { trashDaysLeft, trashSinceLabel } from "@/lib/papierkorb";
import "./papierkorb.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Papierkorb · HausBoard" };

const monthDay = (value: string) =>
  new Date(value).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Berlin",
  });

export default async function TrashPage() {
  await requireAdmin();
  const now = new Date();
  await purgeTrash(now);
  const trash = await listTrash(now);
  const count = trash.tasks.length + trash.shopping.length + trash.people.length;

  return (
    <DetailPage
      title="Papierkorb"
      nav={ADMIN_NAV}
      activeHref="/papierkorb"
      back={{ href: "/einstellungen", label: "Einstellungen" }}
    >
      <section className="hero">
        <h1 className="hero__title"><Icon name="trash" size={28} /> Papierkorb</h1>
      </section>

      <p className="paper__lead">
        Gelöschtes bleibt 30 Tage hier. Danach räumt das Haus auf.
        {count > 0 ? ` Jetzt drin: ${count}.` : ""}
      </p>

      {count === 0 ? (
        <Karte as="section">
          <Leer title="Nichts drin." text="Alles ist da, wo es hingehört." symbol="trash" />
        </Karte>
      ) : null}

      {trash.tasks.length > 0 ? (
        <Karte as="section">
          <h2 className="panel__title"><Icon name="check" size={20} /> Aufgaben</h2>
          <ul className="paper__list">
            {trash.tasks.map((task) => (
              <li key={task.id} className="paper__row">
                <div className="paper__main">
                  <span className="paper__name">{task.title}</span>
                  <span className="paper__meta">
                    {task.areaName} · {task.points} Punkte · gelöscht{" "}
                    {monthDay(task.deletedAt)} · {trashSinceLabel(new Date(task.deletedAt), now)}
                  </span>
                </div>
                <span className="paper__left">
                  noch {trashDaysLeft(new Date(task.deletedAt), now)} Tage
                </span>
                <form action={restoreFromTrashAction}>
                  <input type="hidden" name="kind" value="task" />
                  <input type="hidden" name="id" value={task.id} />
                  <SekundaerKnopf type="submit">
                    Zurückholen
                  </SekundaerKnopf>
                </form>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {trash.shopping.length > 0 ? (
        <Karte as="section">
          <h2 className="panel__title"><Icon name="list" size={20} /> Einkauf</h2>
          <ul className="paper__list">
            {trash.shopping.map((item) => (
              <li key={item.id} className="paper__row">
                <div className="paper__main">
                  <span className="paper__name">
                    {item.name}
                    {item.quantity ? ` · ${item.quantity}` : ""}
                  </span>
                  <span className="paper__meta">
                    {item.category} · gelöscht {monthDay(item.deletedAt)} ·{" "}
                    {trashSinceLabel(new Date(item.deletedAt), now)}
                  </span>
                </div>
                <span className="paper__left">
                  noch {trashDaysLeft(new Date(item.deletedAt), now)} Tage
                </span>
                <form action={restoreFromTrashAction}>
                  <input type="hidden" name="kind" value="shopping" />
                  <input type="hidden" name="id" value={item.id} />
                  <SekundaerKnopf type="submit">
                    Zurückholen
                  </SekundaerKnopf>
                </form>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {trash.people.length > 0 ? (
        <Karte as="section">
          <h2 className="panel__title"><Icon name="user" size={20} /> Personen</h2>
          <ul className="paper__list">
            {trash.people.map((person) => (
              <li key={person.id} className="paper__row">
                <div className="paper__main">
                  <span className="paper__name">{person.name}</span>
                  <span className="paper__meta">
                    {ROLE_LABEL[person.role as Role] ?? person.role} · gelöscht{" "}
                    {monthDay(person.deletedAt)} ·{" "}
                    {trashSinceLabel(new Date(person.deletedAt), now)}
                  </span>
                </div>
                <span className="paper__left">
                  noch {trashDaysLeft(new Date(person.deletedAt), now)} Tage
                </span>
                <form action={restoreFromTrashAction}>
                  <input type="hidden" name="kind" value="person" />
                  <input type="hidden" name="id" value={person.id} />
                  <SekundaerKnopf type="submit">
                    Zurückholen
                  </SekundaerKnopf>
                </form>
              </li>
            ))}
          </ul>
          <p className="paper__hint">
            Nach 30 Tagen verschwindet die Person aus dem Papierkorb; ihr Verlauf
            bleibt lesbar und der alte Code verfällt. Zurückholen gilt sofort.
          </p>
        </Karte>
      ) : null}
    </DetailPage>
  );
}
