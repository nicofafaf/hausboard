import { Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { formatLongDate } from "@/lib/date";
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
}: Props) {
  if (items.length === 0) return null;
  const back = mode === "tv" ? "/tv/erinnerung/abend" : "/muell";

  return (
    <Karte as="section" className={`waste-remind waste-remind--${mode}`} aria-label="Müll-Erinnerung">
      {items.map((item) => {
        const token = tokens?.[keyOf(item)] ?? null;
        const own = viewerId !== null && item.claimedByPersonId === viewerId;
        return (
          <Karte as="article" key={keyOf(item)} className="waste-remind__item">
            <p className="waste-remind__lead">
              {item.lead === "woche" ? "In einer Woche" : "Morgen"}
            </p>
            <h2 className="waste-remind__title"><Icon name="trash" size={20} /> {item.pickup.label}</h2>
            <p className="waste-remind__when">
              {formatLongDate(item.pickup.date)}
              {item.hazardous ? " · Sammelstelle" : ""}
            </p>
            <p className="waste-remind__question">
              {item.hazardous ? "Wer bringt die Schadstoffe hin?" : "Wer stellt sie raus?"}
            </p>

            {item.done ? (
              <p className="waste-remind__done">
                Erledigt{item.pickup.confirmation?.putOutByName
                  ? ` – ${item.pickup.confirmation.putOutByName}`
                  : ""}
                . Danke.
              </p>
            ) : (
              <>
                <div className="waste-remind__people" role="group" aria-label="Wer übernimmt es?">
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
                    <Icon name="check" size={18} /> Erledigt
                  </PrimaerKnopf>
                </form>
              </>
            )}

            <p className="waste-remind__status">
              {item.claimedByName
                ? own
                  ? "Du hast zugesagt."
                  : `${item.claimedByName} stellt raus.`
                : item.suggestedName
                  ? `Noch offen · laut Rotation: ${item.suggestedName}`
                  : "Noch offen."}
              {viewerName && !item.claimedByName && own ? " Du bist dran." : ""}
            </p>
          </Karte>
        );
      })}
    </Karte>
  );
}
