import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import { requireFamily } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadChronik } from "@/lib/mythic/chronik";
import { ladeTauschChronik } from "@/lib/haushalt/tauschDaten";
import "../essen/essen.css";
import "../wochenpack.css";
import "./chronik.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hauschronik · HausBoard" };

function dateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Berlin",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/** Hauschronik am Handy: ruhige Liste, lesbar in Daumenhöhe. */
export default async function ChronikPage() {
  await requireFamily();
  const [entries, tauschEintraege] = await Promise.all([loadChronik(), ladeTauschChronik(5)]);
  const weekKey = weekKeyOf(todayKey());

  return (
    <EssenShell
      title="Hauschronik"
      icon="book"
      sentence="Jedes mythische Gericht bleibt hier stehen: Datum, wer gezogen hat, welches Gericht und welche Kiste."
      week={weekKey.split("-W")[1]}
      back={{ href: "/essen/kisten/staffel" }}
    >
      <section className="chronikpage" aria-label="Hauschronik">
        {entries.length === 0 ? (
          <Leer title="Noch kein mythisches Gericht gezogen." text="Öffne die Mythic-Kiste mit einem Mythic-Schlüssel." symbol="crown" />
        ) : (
          <ol className="chronik__list">
            {entries.map((entry) => (
              <li key={entry.id}>
                <Karte as="article" className="chronik__entry">
                <p className="chronik__when">
                  <time dateTime={entry.drawnAt}>{dateLabel(entry.drawnAt)}</time>
                </p>
                <p className="chronik__who">Gezogen von {entry.personName}</p>
                <h2 className="chronik__dish">{entry.recipeName}</h2>
                <p className="chronik__meta">{entry.chestLabel} · Mythisch · eigene Krone</p>
                </Karte>
              </li>
            ))}
          </ol>
        )}
        {tauschEintraege.length > 0 ? (
          <Karte as="section" className="chronik__tausch" data-chronik-tausch>
            <h2 className="panel__title">Tausch</h2>
            <ul className="chronik__tausch-liste">
              {tauschEintraege.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </Karte>
        ) : null}
        <SekundaerKnopf href="/tv/chronik" className="chronik__tvlink">
          <Icon name="tv" size={18} /> Große Ansicht am TV
        </SekundaerKnopf>
      </section>
    </EssenShell>
  );
}
