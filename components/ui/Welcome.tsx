import CodeEntry from "./CodeEntry";

/** Neutraler Begrüßungszustand ohne Code: keine Namen, kein Login-Formular. */
export default function Welcome({ message, tv = false }: { message: string | null; tv?: boolean }) {
  return (
    <div className={tv ? "page gate gate--kulisse gate--tv" : "page gate gate--kulisse"}>
      <section className="gate__card">
        <p className="eyebrow">HausBoard</p>
        <h1 className="gate__title">Wer ist da?</h1>
        <CodeEntry message={message} />
      </section>
    </div>
  );
}
