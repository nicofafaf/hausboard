import type { Metadata } from "next";
import Link from "next/link";
import "./datenschutz.css";

export const dynamic = "force-static";
export const metadata: Metadata = {
  title: "Datenschutz · HausBoard",
  description: "Wie HausBoard mit Daten umgeht: ohne Tracking, ohne fremde Dienste.",
};

/** W6 P2: Datenschutzseite ohne Web-Tracking, kurz und ruhig. */
export default function DatenschutzPage() {
  return (
    <main className="dseite" data-datenschutz>
      <article className="dseite__text">
        <p className="dseite__marke">HausBoard</p>
        <h1 className="dseite__titel">Datenschutz</h1>
        <p className="dseite__lead">Kurz gesagt: keine Werbung, kein Tracking, keine fremden Dienste.</p>

        <h2 className="dseite__h2">Was wir speichern</h2>
        <p>
          Aufgaben, Erledigungen, Einkauf, Fotos, Einstellungen und Familien-Codes liegen auf unserem
          eigenen Server. Familien-Codes werden nur als Hash gespeichert. Sitzungen laufen über
          sichere Cookies, die die App selbst setzt.
        </p>

        <h2 className="dseite__h2">Was wir nicht tun</h2>
        <p>
          Keine Analyse- oder Werbe-Cookies, keine Tracker, keine fremden Schriften oder Skripte,
          keine Gesichtserkennung. Fotos von Kassenzettel und Kühlschrank werden auf dem Gerät
          verkleinert und bleiben dort, im Speicher des Browsers.
        </p>

        <h2 className="dseite__h2">Push-Nachrichten</h2>
        <p>
          Push kommt nur, wenn du es am Handy einschaltest. Jede Person kann die Erinnerungen
          einzeln abschalten.
        </p>

        <h2 className="dseite__h2">Löschen</h2>
        <p>
          Die Kontolöschung findest du in den Einstellungen. Für Fragen zum eigenen Haushalt genügt
          eine Nachricht an die Person, die HausBoard betreibt.
        </p>

        <p className="dseite__fuss">
          <Link className="dseite__link" href="/einstellungen">
            Zu den Einstellungen
          </Link>
        </p>
      </article>
    </main>
  );
}
