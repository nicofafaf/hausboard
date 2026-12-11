import Link from "next/link";
import CodeEntry from "./CodeEntry";

/** Neutraler Begrüßungszustand ohne Code: keine Namen, kein Login-Formular. */
export default function Welcome({ message }: { message: string | null }) {
  return (
    <div className="page gate gate--kulisse">
      <section className="gate__card">
        <p className="eyebrow">HausBoard</p>
        <h1 className="gate__title">Wer ist da?</h1>
        <CodeEntry message={message} />
        <Link href="/tv" className="gate__link">
          TV-Ansicht öffnen
        </Link>
      </section>
    </div>
  );
}
