import { BrandLockup } from "@/components/brand";
import CodeEntry from "./CodeEntry";
import { pairTvAction } from "@/lib/tv/deviceActions";

/** Neutraler Begrüßungszustand ohne Code: keine Namen, kein Login-Formular. */
export default function Welcome({
  message,
  tv = false,
  pair = false,
}: {
  message: string | null;
  tv?: boolean;
  /** Am Fernseher: einmal koppeln, danach kein PIN mehr. */
  pair?: boolean;
}) {
  return (
    <div className={tv ? "page gate gate--kulisse gate--tv" : "page gate gate--kulisse"}>
      <section className="gate__card">
        <p className="eyebrow gate__brand"><BrandLockup markSize={tv ? 36 : 24} /></p>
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
