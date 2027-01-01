import { PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { tauschAblehnenAction, tauschBestaetigenAction } from "@/lib/haushalt/tauschActions";
import type { TauschAnzeige } from "@/lib/haushalt/tauschDaten";
import "./tausch.css";

/**
 * W5 P7: Offene Tauschanfragen am Handy. Jede der beiden Personen bestätigt
 * einmal; erst danach wandern Aufgabe und Punkte. Ruhig, ohne Erklärtexte.
 */
export default function TauschAnfrage({
  anfragen,
  personId,
}: {
  anfragen: TauschAnzeige[];
  personId: string;
}) {
  if (anfragen.length === 0) return null;
  return (
    <ul className="tausch-liste" data-tausch-liste>
      {anfragen.map((anfrage) => {
        const ichBinGeber = anfrage.vonId === personId;
        const offenFuerMich = !anfrage.ichHabeBestaetigt;
        return (
          <li key={anfrage.id} className="tausch-row" data-tausch-row data-tausch-status={anfrage.status}>
            <p className="tausch-row__titel">
              {anfrage.vonName} → {anfrage.anName}: {anfrage.titel}
            </p>
            <p className="tausch-row__stand" data-tausch-stand>
              {anfrage.statusText}
            </p>
            <div className="tausch-row__aktionen">
              {offenFuerMich ? (
                <form action={tauschBestaetigenAction} className="inline">
                  <input type="hidden" name="handoverId" value={anfrage.id} />
                  <PrimaerKnopf type="submit">
                    {ichBinGeber ? "Tausch bestätigen" : "Annehmen"}
                  </PrimaerKnopf>
                </form>
              ) : null}
              <form action={tauschAblehnenAction} className="inline">
                <input type="hidden" name="handoverId" value={anfrage.id} />
                <input type="hidden" name="personId" value={personId} />
                <SekundaerKnopf type="submit">Ablehnen</SekundaerKnopf>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
