import { Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { formatLongDate } from "@/lib/date";
import type { Sprache } from "@/lib/i18n/texte";
import { sFuer } from "@/lib/i18n/ui";
import { claimWasteAction, confirmWasteDoneAction } from "@/lib/haushalt/wasteActions";
import type { WasteReminderItem } from "@/lib/haushalt/wasteReminder";

interface Props {
  items: WasteReminderItem[];
  people: { id: string; name: string }[];
  /** Am TV ohne Sitzung; dort kommt der Schlüssel aus der Seite mit. */
  mode: "phone" | "tv";
  tokens?: Record<string, string>;
  viewerId?: string | null;
  viewerName?: string | null;
  sprache?: Sprache;
}

function keyOf(item: WasteReminderItem): string {
  return `${item.pickup.kind}|${item.pickup.date}`;
}

/**
 * „Morgen: Gelbe Tonne – wer stellt sie raus?“ mit drei Namensknöpfen und
 * „Erledigt“. Keine Punkte, keine Mahnung; die Zusage ist freiwillig.
 * „Morgen“ steht als Wort da, nicht nur als Farbe.
 */
export default function WasteReminderCard({
  items,
  people,
  mode,
  tokens,
  viewerId = null,
  viewerName = null,
  sprache = "de",
}: Props) {
  const t = sFuer(sprache);
  if (items.length === 0) return null;
  const back = mode === "tv" ? "/tv/erinnerung/abend" : "/muell";

  if (mode === "tv") {
    // Kompakte TV-Karten im Keyart-Abend: pro Termin eine Zeile mit Infos links
    // und den echten Formularen rechts. Der Handy-Zweig darunter bleibt gleich.
    return (
      <section className="waste-remind waste-remind--tv" aria-label={t("Müll-Erinnerung")}>
        {items.map((item) => {
          const token = tokens?.[keyOf(item)] ?? null;
          const own = viewerId !== null && item.claimedByPersonId === viewerId;
          return (
            <article
              key={keyOf(item)}
              className="waste-remind__item"
              data-waste-key={`${item.pickup.kind}|${item.pickup.date}`}
            >
              <div className="waste-remind__info">
                <p className="waste-remind__lead">
                  {item.lead === "woche" ? t("In einer Woche") : t("Morgen")}
                </p>
                <h2 className="waste-remind__title">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6" />
                  </svg>{" "}
                  {item.pickup.label}
                </h2>
                <p className="waste-remind__when">
                  {formatLongDate(item.pickup.date, sprache)}
                  {item.hazardous ? ` · ${t("Sammelstelle")}` : ""}
                </p>
                <p className="waste-remind__question">
                  {item.hazardous ? t("Wer bringt die Schadstoffe hin?") : t("Wer stellt sie raus?")}
                </p>
                <p className="waste-remind__status">
                  {item.claimedByName
                    ? own
                      ? t("Du hast zugesagt.")
                      : t("{x} stellt raus.", { x: item.claimedByName })
                    : item.suggestedName
                      ? t("Noch offen · laut Rotation: {x}", { x: item.suggestedName })
                      : t("Noch offen.")}
                  {viewerName && !item.claimedByName && own ? " Du bist dran." : ""}
                </p>
              </div>

              <div className="waste-remind__actions">
                {item.done ? (
                  <p className="waste-remind__done">
                    {t("Erledigt")}
                    {item.pickup.confirmation?.putOutByName
                      ? ` – ${item.pickup.confirmation.putOutByName}`
                      : ""}
                    . {t("Danke.")}
                  </p>
                ) : (
                  <>
                    <div className="waste-remind__people" role="group" aria-label={t("Wer übernimmt es?")}>
                      {people.map((person) => (
                        <form key={person.id} action={claimWasteAction}>
                          <input type="hidden" name="kind" value={item.pickup.kind} />
                          <input type="hidden" name="date" value={item.pickup.date} />
                          <input type="hidden" name="personId" value={person.id} />
                          <input type="hidden" name="returnTo" value={back} />
                          {token ? <input type="hidden" name="token" value={token} /> : null}
                          <button
                            type="submit"
                            className="waste-remind__person"
                            aria-pressed={item.claimedByPersonId === person.id}
                          >
                            {person.name}
                          </button>
                        </form>
                      ))}
                    </div>

                    <form action={confirmWasteDoneAction} className="waste-remind__done-form">
                      <input type="hidden" name="kind" value={item.pickup.kind} />
                      <input type="hidden" name="date" value={item.pickup.date} />
                      <input type="hidden" name="returnTo" value={back} />
                      {token ? <input type="hidden" name="token" value={token} /> : null}
                      <button type="submit" className="waste-remind__done-button">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M5 12l4 4L19 6" />
                        </svg>{" "}
                        {t("Erledigt")}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>
    );
  }

  return (
    <Karte as="section" className={`waste-remind waste-remind--${mode}`} aria-label={t("Müll-Erinnerung")}>
      {items.map((item) => {
        const token = tokens?.[keyOf(item)] ?? null;
        const own = viewerId !== null && item.claimedByPersonId === viewerId;
        return (
          <Karte as="article" key={keyOf(item)} className="waste-remind__item">
            <p className="waste-remind__lead">
              {item.lead === "woche" ? t("In einer Woche") : t("Morgen")}
            </p>
            <h2 className="waste-remind__title"><Icon name="trash" size={20} /> {item.pickup.label}</h2>
            <p className="waste-remind__when">
              {formatLongDate(item.pickup.date, sprache)}
              {item.hazardous ? ` · ${t("Sammelstelle")}` : ""}
            </p>
            <p className="waste-remind__question">
              {item.hazardous ? t("Wer bringt die Schadstoffe hin?") : t("Wer stellt sie raus?")}
            </p>

            {item.done ? (
              <p className="waste-remind__done">
                {t("Erledigt")}{item.pickup.confirmation?.putOutByName
                  ? ` – ${item.pickup.confirmation.putOutByName}`
                  : ""}
                . {t("Danke.")}
              </p>
            ) : (
              <>
                <div className="waste-remind__people" role="group" aria-label={t("Wer übernimmt es?")}>
                  {people.map((person) => (
                    <form key={person.id} action={claimWasteAction}>
                      <input type="hidden" name="kind" value={item.pickup.kind} />
                      <input type="hidden" name="date" value={item.pickup.date} />
                      <input type="hidden" name="personId" value={person.id} />
                      <input type="hidden" name="returnTo" value={back} />
                      {token ? <input type="hidden" name="token" value={token} /> : null}
                      <SekundaerKnopf
                        type="submit"
                        className="waste-remind__person"
                        aria-pressed={item.claimedByPersonId === person.id}
                      >
                        {person.name}
                      </SekundaerKnopf>
                    </form>
                  ))}
                </div>

                <form action={confirmWasteDoneAction} className="waste-remind__done-form">
                  <input type="hidden" name="kind" value={item.pickup.kind} />
                  <input type="hidden" name="date" value={item.pickup.date} />
                  <input type="hidden" name="returnTo" value={back} />
                  {token ? <input type="hidden" name="token" value={token} /> : null}
                  <PrimaerKnopf type="submit" className="waste-remind__done-button">
                    <Icon name="check" size={18} /> {t("Erledigt")}
                  </PrimaerKnopf>
                </form>
              </>
            )}

            <p className="waste-remind__status">
              {item.claimedByName
                ? own
                  ? t("Du hast zugesagt.")
                  : t("{x} stellt raus.", { x: item.claimedByName })
                : item.suggestedName
                  ? t("Noch offen · laut Rotation: {x}", { x: item.suggestedName })
                  : t("Noch offen.")}
              {viewerName && !item.claimedByName && own ? " Du bist dran." : ""}
            </p>
          </Karte>
        );
      })}
    </Karte>
  );
}
