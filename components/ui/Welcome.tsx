import { BrandLockup } from "@/components/brand";
import LoginFlow from "@/components/auth/LoginFlow";
import CodeEntry from "./CodeEntry";
import { loadLoginPeople } from "@/lib/login/load";
import { pairTvAction } from "@/lib/tv/deviceActions";

/**
 * Anmeldung: am Handy mit Personenauswahl und Gesichtern, am TV mit großem
 * Code-Feld und Kopplungs-Knopf. Keine Code-Hashes, keine privaten Felder.
 */
export default async function Welcome({
  message,
  tv = false,
  pair = false,
}: {
  message: string | null;
  tv?: boolean;
  /** Am Fernseher: einmal koppeln, danach kein PIN mehr. */
  pair?: boolean;
}) {
  if (!tv) {
    const people = await loadLoginPeople().catch(() => []);
    return <LoginFlow people={people} message={message} />;
  }

  return (
    <div className="page gate gate--kulisse gate--tv">
      <section className="gate__card">
        <p className="eyebrow gate__brand"><BrandLockup markSize={36} /></p>
        <h1 className="gate__title">Wer ist da?</h1>
        <CodeEntry message={message} />
        {pair ? (
          <form className="gate__pair" action={pairTvAction}>
            <button type="submit" className="gate__pair-button">
              Dieses Gerät koppeln
            </button>
            <p className="gate__pair-hint">
              Einmal koppeln. Danach bleibt dieser Fernseher 180 Tage angemeldet.
            </p>
          </form>
        ) : null}
      </section>
    </div>
  );
}
