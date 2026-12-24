import type { Metadata } from "next";
import Link from "next/link";
import { BrandCorner, BrandLockup, BrandMark, BrandWordmark } from "@/components/brand";
import { requireAdminPage } from "@/lib/auth";
import { BRAND_MARK_PATHS, WORDMARK_PATHS } from "@/lib/brand/marke";
import "./marke.css";

export const metadata: Metadata = { title: "Marke · HausBoard" };

const SIZES = [16, 24, 32, 48, 96] as const;

/**
 * Marken-Schaufenster: alle Varianten, Größen, Mindestabstand und Regeln.
 * Nur für Admin erreichbar, nur Schau – keine Daten, keine Aktionen.
 */
export default async function MarkePage() {
  await requireAdminPage();
  return (
    <main className="marke" data-brand-page="marke">
      <header className="marke__head">
        <p className="marke__kicker">HausBoard · Marke</p>
        <h1 className="marke__title">Zeichen, Wortmarke, Anwendung</h1>
        <p className="marke__lead">
          Eine Familie aus eigenen Linien: das Haus mit dem Board im 24er-Raster, Strich 1,75,
          runde Enden – und „HausBoard“ als reine Pfade, ohne Schriftdatei.
        </p>
        <Link className="marke__back" href="/dev/styleguide">
          Zum Styleguide
        </Link>
      </header>

      <section className="marke__block" aria-labelledby="marke-varianten">
        <h2 id="marke-varianten">Varianten</h2>
        <div className="marke__grid">
          <article className="marke__card marke__card--dark" data-brand-variant="hell-auf-dunkel">
            <div className="marke__stage">
              <BrandLockup markSize={64} wordHeight={44} wordVariant="light" />
            </div>
            <h3>Hell auf dunkel</h3>
            <p>Der Standard: Messingzeichen und warmes Licht auf #0b0d10.</p>
          </article>

          <article className="marke__card marke__card--paper" data-brand-variant="dunkel-auf-hell">
            <div className="marke__stage">
              <BrandLockup markSize={64} markVariant="dark" wordHeight={44} wordVariant="dark" />
            </div>
            <h3>Dunkel auf hell</h3>
            <p>Nur für Druck und PDF: #0b0d10 auf Papier #f2efe9.</p>
          </article>

          <article className="marke__card marke__card--dark" data-brand-variant="einfarbig">
            <div className="marke__stage marke__stage--mono">
              <BrandMark size={64} variant="light" />
              <BrandWordmark height={40} variant="light" />
            </div>
            <h3>Einfarbig</h3>
            <p>Eine Farbe, keine Fläche: als helle Fassung auf dunklem Grund.</p>
          </article>

          <article className="marke__card marke__card--dark" data-brand-variant="klein">
            <div className="marke__stage marke__stage--small">
              <BrandMark size={16} variant="brass" />
              <BrandWordmark height={16} variant="light" />
            </div>
            <h3>Klein</h3>
            <p>Ab 16 px lesbar: Zeichen und Wortmarke bleiben getrennt erkennbar.</p>
          </article>

          <article className="marke__card marke__card--dark marke__card--wide" data-brand-variant="tv-ecke">
            <div className="marke__stage marke__stage--tv">
              <span className="marke__tvsim">
                <BrandCorner />
              </span>
            </div>
            <h3>TV-Ecke</h3>
            <p>Dezent oben rechts auf der Bühne: Zeichen 34 px, Wortmarke 24 px.</p>
          </article>
        </div>
      </section>

      <section className="marke__block" aria-labelledby="marke-groessen">
        <h2 id="marke-groessen">Größen 16 / 24 / 32 / 48 / 96 px</h2>
        <div className="marke__sizes">
          {SIZES.map((size) => (
            <div className="marke__size" key={size} data-brand-size={size}>
              <div className="marke__sizerow">
                <BrandMark size={size} variant="brass" />
                <BrandWordmark height={Math.round(size * 0.75)} variant="light" />
              </div>
              <span>{size} px</span>
            </div>
          ))}
        </div>
      </section>

      <section className="marke__block" aria-labelledby="marke-abstand">
        <h2 id="marke-abstand">Mindestabstand</h2>
        <div className="marke__clear">
          <div className="marke__clearspace" data-brand-clearance="0.5">
            <BrandMark size={96} variant="brass" />
          </div>
          <p>
            Ringe um die Bildmarke: mindestens die halbe Markenhöhe bleibt frei. Zwischen Bild-
            und Wortmarke liegt derselbe halbe Wert. Nichts rückt näher heran.
          </p>
        </div>
      </section>

      <section className="marke__block" aria-labelledby="marke-pwa">
        <h2 id="marke-pwa">App-Icon und Splash</h2>
        <div className="marke__pwa">
          <figure>
            <img src="/icons/icon-192.png" width="96" height="96" alt="HausBoard App-Icon 192 px" />
            <figcaption>Icon 192 px</figcaption>
          </figure>
          <figure>
            <img src="/icons/icon-512.png" width="144" height="144" alt="HausBoard App-Icon 512 px" />
            <figcaption>Icon 512 px</figcaption>
          </figure>
          <figure>
            <img
              src="/icons/icon-maskable-512.png"
              width="144"
              height="144"
              alt="HausBoard maskierbares Icon 512 px"
            />
            <figcaption>Maskable 512 px</figcaption>
          </figure>
          <figure>
            <img
              src="/icons/splash-1170x2532.png"
              width="96"
              height="208"
              alt="HausBoard Splash 1170 × 2532 px"
            />
            <figcaption>Splash 1170 × 2532</figcaption>
          </figure>
        </div>
        <p className="marke__note">
          Alle Icons und Startbilder entstehen aus der Bildmarke in <code>lib/brand/marke.ts</code>.
          Kein KI-Bild, keine Fremddatei. Das maskierbare Icon hält 22 % Rand frei.
        </p>
      </section>

      <section className="marke__block" aria-labelledby="marke-regeln">
        <h2 id="marke-regeln">Do / Don&apos;t</h2>
        <div className="marke__rules">
          <article className="marke__rule marke__rule--do">
            <h3>Do</h3>
            <ul>
              <li>Bildmarke auf #0b0d10 in Messing #c9a227, Wortmarke in #f2efe9.</li>
              <li>Fester Abstand: halbe Bildmarkenhöhe zwischen Zeichen und Wortmarke.</li>
              <li>Für Druck und PDF die dunkle Fassung auf Papier #f2efe9.</li>
              <li>Klein ab 16 px: Zeichen bleibt allein, Wortmarke daneben.</li>
              <li>Auf TV dezent in der Ecke, nie über Inhalt legen.</li>
            </ul>
          </article>
          <article className="marke__rule marke__rule--dont">
            <h3>Don&apos;t</h3>
            <ul>
              <li>Keine Verläufe, Schatten, Gläser, Neon oder Blau.</li>
              <li>Keine andere Schrift in die Wortmarke setzen oder sie umbauen.</li>
              <li>Zeichen nicht verzerren, drehen oder mit Text überlagern.</li>
              <li>Wortmarke nicht in Messing einfärben; sie bleibt hell oder dunkel.</li>
              <li>Kein Bild, kein Emoji und kein KI-Bild als Ersatz.</li>
            </ul>
          </article>
        </div>
        <p className="marke__note">
          Bildmarke: {BRAND_MARK_PATHS.length} Pfade. Wortmarke: {WORDMARK_PATHS.length} Pfade, kein
          Text-Element. SVG-Dateien:{" "}
          <a href="/brand/hausboard-mark.svg">Bildmarke</a>,{" "}
          <a href="/brand/hausboard-wordmark.svg">Wortmarke</a>,{" "}
          <a href="/brand/hausboard-full.svg">Vollmarke</a>.
        </p>
      </section>
    </main>
  );
}
