import LoginFlow from "@/components/auth/LoginFlow";
import TvGate from "@/components/tv/TvGate";
import { loadLoginPeople } from "@/lib/login/load";

/**
 * Anmeldung: am Handy mit Personenauswahl und Gesichtern, am TV mit großem
 * Kopplungscode und leisem Weg zur TV-Anmeldung. Keine Code-Hashes, keine
 * privaten Felder.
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

  // Am TV beginnt der erste Eindruck mit dem Kopplungscode. Anmelden bleibt
  // als leiser zweiter Weg in TvGate erreichbar.
  void message;
  void pair;
  return <TvGate />;
}
