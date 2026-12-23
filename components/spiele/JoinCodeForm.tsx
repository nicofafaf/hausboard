/**
 * Ein sichtbarer Code-Eingang für den Spiele-Bereich und die Beitrittsseite.
 * Absenden ist ein normaler GET-Aufruf; die Prüfung bleibt serverseitig.
 */
import { PrimaerKnopf } from "@/components/ui/hb";

export default function JoinCodeForm({
  defaultCode = "",
  autoFocus = false,
}: {
  defaultCode?: string;
  autoFocus?: boolean;
}) {
  return (
    <form className="join-code" action="/spiele/beitreten" method="get">
      <label htmlFor="join-code">Code eingeben</label>
      <div className="join-code__row">
        <input
          id="join-code"
          name="code"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          defaultValue={defaultCode}
          placeholder="000000"
          autoComplete="off"
          autoFocus={autoFocus}
          aria-label="Code eingeben"
          required
        />
        <PrimaerKnopf type="submit" >
          Beitreten
        </PrimaerKnopf>
      </div>
    </form>
  );
}
