import Link from "next/link";
import CodeEntry from "./CodeEntry";

/** Neutraler Begrüßungszustand ohne Code: keine Namen, kein Login-Formular. */
export default function Welcome({ message }: { message: string | null }) {
  return (
    <div className="page gate gate--kulisse">
      <section className="gate__card">
        <p className="eyebrow">HausBoard</p>
        <h1 className="gate__title">Wer ist da?</h1>
        <p className="gate__text">
          Eigenen Code eingeben oder den Gast-Code. Kein Passwort, keine E-Mail – nur Ziffern.
        </p>
        <CodeEntry message={message} />
        <p className="gate__hint">
          Den eigenen Code gibt Nico weiter. Die TV-Ansicht läuft ohne Anmeldung weiter, nur
          lesend und ohne private Räume.
        </p>
        <Link href="/tv" className="gate__link">
          TV-Ansicht öffnen
        </Link>
      </section>
    </div>
  );
}
