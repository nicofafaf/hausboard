import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/hb";
import { BrandCorner } from "@/components/brand";
import TvClock from "@/components/tv/TvClock";
import TvFace from "@/components/tv/TvFace";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { requireTvPage } from "@/lib/auth";
import { runningRooms } from "@/lib/games/runtime";
import "./spiele.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Spiele · TV · HausBoard" };

/** Spiele-Auswahl am TV: drei große Ziele, ruhig und ohne Scrollen. */
export default async function TvSpielePage() {
  await requireTvPage();
  const running = runningRooms(Date.now(), "familieparty")[0] ?? null;

  return (
    <>
      <TvPagePresence stage="spiele" title="Spiele" hint="FamilieParty und Kistenstaffel" />
      <main className="tvspiele tvframe" aria-label="Spiele am Fernseher">
        <TvFace topic="spiele" />
        <header className="tvspiele__head">
          <div className="tvspiele__headtext">
            <p className="tvspiele__kicker">HausBoard · Spiele</p>
            <h1 className="tvspiele__title">Spiele</h1>
          </div>
          <BrandCorner className="tvspiele__brand" />
          <TvClock />
        </header>

        <section className="tvspiele__grid" aria-label="Spiel auswählen">
          <Link href="/tv/familieparty" className="tvspiele__card tv-card">
            <span className="tvspiele__icon" aria-hidden="true">
              <Icon name="gamepad" size={44} variant="filled" />
            </span>
            <span className="tvspiele__name">FamilieParty</span>
            <span className="tvspiele__text">
              {running
                ? `Runde ${running.round} von ${running.totalRounds} läuft. Öffne die Bühne.`
                : "Starte eine Partie am Handy und öffne hier die Bühne."}
            </span>
            <span className="tvspiele__action">Öffnen</span>
          </Link>

          <Link href="/tv/kisten" className="tvspiele__card tv-card">
            <span className="tvspiele__icon" aria-hidden="true">
              <Icon name="box" size={44} variant="filled" />
            </span>
            <span className="tvspiele__name">Kistenstaffel</span>
            <span className="tvspiele__text">Sieh dir die Talerkisten, Schlüssel und Züge an.</span>
            <span className="tvspiele__action">Öffnen</span>
          </Link>

          <Link href="/tv/rueckblick" className="tvspiele__card tv-card">
            <span className="tvspiele__icon" aria-hidden="true">
              <Icon name="trophy" size={44} variant="filled" />
            </span>
            <span className="tvspiele__name">Rückblick</span>
            <span className="tvspiele__text">Sieh dir die letzten Runden und Punkte an.</span>
            <span className="tvspiele__action">Öffnen</span>
          </Link>
        </section>

        <footer className="tvspiele__foot">Wähle ein Spiel. Die Partie startet am Handy.</footer>
      </main>
    </>
  );
}
