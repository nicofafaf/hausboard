import Link from "next/link";
import { spielabendJoinAction } from "@/lib/gameActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Spielabend beitreten · HausBoard" };

const FEHLER: Record<string, string> = {
  code: "Dieser Code passt nicht. Er gilt zehn Minuten – frag am TV noch einmal nach.",
  gesperrt: "Zu viele Versuche. Bitte in ein paar Minuten noch einmal.",
};

/**
 * Beitritt zu einem laufenden Spielabend – ohne Anmeldung und ohne
 * Haushalts-Gast-Code. Der Code steht am TV und gilt zehn Minuten.
 */
export default async function SpielabendBeitrittPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const params = await searchParams;
  const fehler = params.fehler ? (FEHLER[params.fehler] ?? null) : null;

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Spielabend · Beitritt</p>
        <h1 className="hero__title">Mitspielen</h1>
        <p className="hero__meta">
          Der sechsstellige Code steht am TV. Er gilt zehn Minuten und nur für diesen Abend – ein
          Gast-Code ist nicht nötig.
        </p>
      </section>

      {fehler ? <p className="notice">{fehler}</p> : null}

      <form action={spielabendJoinAction} className="joinform joinform--abend">
        <input
          name="code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="000000"
          aria-label="Beitritts-Code vom TV"
          required
        />
        <input
          name="name"
          maxLength={20}
          placeholder="Dein Vorname"
          aria-label="Name für die Anzeige am TV"
          autoComplete="off"
        />
        <button type="submit" className="btn">
          Beitreten
        </button>
      </form>

      <p className="panel__hint">
        Wer schon im Haushalt angemeldet ist, kommt mit demselben Code direkt in den Abend.{" "}
        <Link href="/bereich/spiele">Zurück zum Spiele-Hub</Link>
      </p>
    </div>
  );
}
