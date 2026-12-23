"use client";

import { useState, type ReactNode } from "react";
import { designTokens } from "@/app/design/tokens";
import {
  Aufgabenzeile,
  Dialog,
  Erfolg,
  Fehler,
  Fokusring,
  Fortschritt,
  Karte,
  Laden,
  Leer,
  Leiste,
  PersonenChip,
  PrimaerKnopf,
  SekundaerKnopf,
  Icon,
  ICON_LABELS,
  ICON_NAMES,
  Symbolknopf,
  Zahlenanzeige,
} from "@/components/ui/hb";

const COLOR_ROLES: Record<keyof typeof designTokens.colors, string> = {
  bg: "Grundfläche",
  surface: "Erhöhte Fläche",
  line: "Kante und Rahmen",
  brass: "Messing, Fokus, aktive Aktion",
  light: "Warmes Licht, Primärtext",
  muted: "Sekundärtext",
  success: "Erfolg (nie allein)",
  warning: "Warnung (nie allein)",
};

const TYPE_ROWS: {
  name: string;
  cssVar: string;
  size: number;
  className: string;
  sample: string;
  use: string;
}[] = [
  {
    name: "typography.tv.title",
    cssVar: "--ds-type-tv-title",
    size: designTokens.typography.tv.title,
    className: "sg-type--tv-title",
    sample: "Heute",
    use: "TV-Titel",
  },
  {
    name: "typography.tv.section",
    cssVar: "--ds-type-tv-section",
    size: designTokens.typography.tv.section,
    className: "sg-type--tv-section",
    sample: "Haushalt",
    use: "TV-Bereich",
  },
  {
    name: "typography.tv.content",
    cssVar: "--ds-type-tv-content",
    size: designTokens.typography.tv.content,
    className: "sg-type--tv-content",
    sample: "Aufgaben",
    use: "TV-Inhalt",
  },
  {
    name: "typography.tv.small",
    cssVar: "--ds-type-tv-small",
    size: designTokens.typography.tv.small,
    className: "sg-type--tv-small",
    sample: "Hinweis",
    use: "TV kleinste Stufe",
  },
  {
    name: "typography.mobile.title",
    cssVar: "--ds-type-mobile-title",
    size: designTokens.typography.mobile.title,
    className: "sg-type--mobile-title",
    sample: "Personen",
    use: "Handy-Titel",
  },
  {
    name: "typography.mobile.card",
    cssVar: "--ds-type-mobile-card",
    size: designTokens.typography.mobile.card,
    className: "sg-type--mobile-card",
    sample: "Aufgabe erledigen",
    use: "Karte und Knopf",
  },
  {
    name: "typography.mobile.body",
    cssVar: "--ds-type-mobile-body",
    size: designTokens.typography.mobile.body,
    className: "sg-type--mobile-body",
    sample: "Ruhiger Text",
    use: "Fließtext",
  },
  {
    name: "typography.mobile.small",
    cssVar: "--ds-type-mobile-small",
    size: designTokens.typography.mobile.small,
    className: "sg-type--mobile-small",
    sample: "Nebentext",
    use: "Nebentext",
  },
];

const MOTIONS: {
  key: keyof typeof designTokens.motion.durations;
  label: string;
  cssVar: string;
  easing: string;
  easingVar: string;
  text: string;
  sample: string;
}[] = [
  {
    key: "focus",
    label: "Fokus",
    cssVar: "--ds-dur-focus",
    easing: "standard",
    easingVar: "--ds-ease-standard",
    text: "Fokusring erscheint",
    sample: "Fokus",
  },
  {
    key: "press",
    label: "Drücken",
    cssVar: "--ds-dur-press",
    easing: "standard",
    easingVar: "--ds-ease-standard",
    text: "Knopf gibt nach",
    sample: "Drücken",
  },
  {
    key: "card",
    label: "Karte",
    cssVar: "--ds-dur-card",
    easing: "out",
    easingVar: "--ds-ease-out",
    text: "Karte und Balken gleiten",
    sample: "Karte",
  },
  {
    key: "section",
    label: "Bereich",
    cssVar: "--ds-dur-section",
    easing: "out",
    easingVar: "--ds-ease-out",
    text: "Bereich blendet über",
    sample: "Bereich",
  },
  {
    key: "stage",
    label: "Bühne",
    cssVar: "--ds-dur-stage",
    easing: "out",
    easingVar: "--ds-ease-out",
    text: "TV-Bühne blendet langsam über",
    sample: "Bühne",
  },
  {
    key: "number",
    label: "Zahl",
    cssVar: "--ds-dur-number",
    easing: "out",
    easingVar: "--ds-ease-out",
    text: "Zahl zählt ruhig ein",
    sample: "42",
  },
];

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className="sg-section" id={id} aria-labelledby={`${id}-title`}>
      <header className="sg-section__head">
        <h2 className="sg-section__title" id={`${id}-title`}>
          {title}
        </h2>
        <p className="sg-section__intro">{intro}</p>
      </header>
      {children}
    </section>
  );
}

function ItemHead({
  name,
  className,
  children,
}: {
  name: string;
  className: string;
  children?: ReactNode;
}) {
  return (
    <header className="sg-item__head">
      <h3 className="sg-item__title">{name}</h3>
      <code className="sg-code">
        {name} · {className}
      </code>
      {children}
    </header>
  );
}

export default function Styleguide() {
  const [tab, setTab] = useState("heute");
  const [motionTick, setMotionTick] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [area, setArea] = useState("a");
  const [numberKey, setNumberKey] = useState(0);
  const [taler, setTaler] = useState(12);
  const [talerStart, setTalerStart] = useState(0);
  const [taskDone, setTaskDone] = useState(false);
  const [taskKey, setTaskKey] = useState(0);

  return (
    <div className="sg">
      <section className="sg-hero" aria-labelledby="sg-title">
        <p className="sg-kicker">HausBoard · Design-Bibel</p>
        <h1 className="sg-title" id="sg-title">
          Styleguide
        </h1>
        <p className="sg-lead">
          Das Schaufenster der Design-Bibel: jede Farbe, jede Schriftstufe, jeder Baustein und
          jeder Zustand kommt aus einer Quelle. Der TV-Rahmen aus Runde 20 bleibt die Grundlage.
        </p>
        <div className="sg-hero__meta">
          <code className="sg-code">app/design/tokens.ts</code>
          <code className="sg-code">app/design/tokens.css</code>
          <code className="sg-code">components/ui/hb</code>
          <code className="sg-code">npm run design:tokens</code>
        </div>
        <Leiste
          ariaLabel="Styleguide-Abschnitte"
          value=""
          items={[
            { id: "farben", label: "Farben", href: "#farben" },
            { id: "schrift", label: "Schrift", href: "#schrift" },
            { id: "bewegung", label: "Bewegung", href: "#bewegung" },
            { id: "ablaeufe", label: "Abläufe", href: "#ablaeufe" },
            { id: "komponenten", label: "Komponenten", href: "#komponenten" },
            { id: "zustaende", label: "Zustände", href: "#zustaende" },
            { id: "symbole", label: "Symbole", href: "#symbole" },
          ]}
        />
      </section>

      <Section
        id="farben"
        title="Farben"
        intro="Sechs ruhige Hausfarben plus zwei Funktionsfarben. Farbe ist nie die einzige Information."
      >
        <div className="sg-colors">
          {(Object.keys(designTokens.colors) as (keyof typeof designTokens.colors)[]).map((key) => {
            const value = designTokens.colors[key];
            return (
              <article className="sg-color" key={key}>
                <span className="sg-color__swatch" style={{ backgroundColor: value }} aria-hidden="true" />
                <span className="sg-color__body">
                  <span className="sg-color__name">{key}</span>
                  <code className="sg-code">--ds-color-{key}</code>
                  <span className="sg-color__value">
                    {value} · {COLOR_ROLES[key]}
                  </span>
                </span>
              </article>
            );
          })}
        </div>
      </Section>

      <Section
        id="schrift"
        title="Schriftgrößen"
        intro="Acht Stufen: vier für den TV (ab 28 px) und vier für das Handy. Alles andere leitet sich davon ab."
      >
        <div className="sg-type">
          {TYPE_ROWS.map((row) => (
            <article className="sg-type__row" key={row.name}>
              <div className="sg-type__meta">
                <span className="sg-type__use">{row.use}</span>
                <code className="sg-code">{row.name}</code>
                <code className="sg-code">
                  {row.cssVar}: {row.size}px
                </code>
              </div>
              <p className={`sg-type__sample ${row.className}`}>{row.sample}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        id="raster"
        title="Abstände, Radien und Licht"
        intro="Abstände nur 4/8/12/16/24/32/48, Radien nur 8/12/16/24. Schatten und Licht bleiben leise."
      >
        <div className="sg-grid sg-grid--tokens">
          <article className="sg-item">
            <ItemHead name="Abstände" className="space.1 … space.7" />
            <div className="sg-spaces">
              {(Object.keys(designTokens.space) as unknown as (keyof typeof designTokens.space)[]).map(
                (key) => {
                  const value = designTokens.space[key];
                  return (
                    <div className="sg-space" key={key}>
                      <span className="sg-space__bar" style={{ width: `${value}px` }} aria-hidden="true" />
                      <code className="sg-code">
                        --ds-space-{key}: {value}px
                      </code>
                    </div>
                  );
                },
              )}
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Radien" className="radii.sm … radii.xl" />
            <div className="sg-radii">
              {(Object.keys(designTokens.radii) as (keyof typeof designTokens.radii)[]).map((key) => {
                const value = designTokens.radii[key];
                return (
                  <div className="sg-radius" key={key}>
                    <span
                      className="sg-radius__box"
                      style={{ borderRadius: `${value}px` }}
                      aria-hidden="true"
                    />
                    <code className="sg-code">
                      --ds-radius-{key}: {value}px
                    </code>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Schatten und Licht" className="shadows · light" />
            <div className="sg-shadows">
              <div className="sg-shadow sg-shadow--1">
                <code className="sg-code">--ds-shadow-1</code>
                <span>Karte, Zeile</span>
              </div>
              <div className="sg-shadow sg-shadow--2">
                <code className="sg-code">--ds-shadow-2</code>
                <span>Dialog, erhöhte Fläche</span>
              </div>
              <div className="sg-shadow sg-shadow--focus">
                <code className="sg-code">--ds-shadow-focus</code>
                <span>Fokusring</span>
              </div>
              <div className="sg-light">
                <span className="sg-light__dot sg-light__dot--wash" aria-hidden="true" />
                <code className="sg-code">--ds-light-wash</code>
              </div>
              <div className="sg-light">
                <span className="sg-light__dot sg-light__dot--success" aria-hidden="true" />
                <code className="sg-code">--ds-light-successWash</code>
              </div>
              <div className="sg-light">
                <span className="sg-light__dot sg-light__dot--warning" aria-hidden="true" />
                <code className="sg-code">--ds-light-warningWash</code>
              </div>
            </div>
          </article>
        </div>
      </Section>

      <Section
        id="bewegung"
        title="Bewegung"
        intro="Sechs Dauern und zwei weiche Kurven aus den Tokens. Ruhig, kurz und ohne Sprung; bei reduzierter Bewegung steht alles still."
      >
        <div className="sg-motions">
          {MOTIONS.map((motion) => {
            const duration = designTokens.motion.durations[motion.key];
            const easing =
              designTokens.motion.easing[motion.easing as keyof typeof designTokens.motion.easing];
            return (
              <article className="sg-motion" key={motion.key}>
                <header className="sg-motion__head">
                  <h3 className="sg-item__title">{motion.label}</h3>
                  <code className="sg-code">
                    {motion.cssVar}: {duration}ms
                  </code>
                </header>
                <p className="sg-motion__text">{motion.text}</p>
                <code className="sg-code">
                  {motion.easingVar} = {easing}
                </code>
                <div className="sg-motion__stage">
                  <span
                    key={`${motion.key}-${motionTick}`}
                    className={`sg-motion__sample sg-anim--${motion.key}`}
                    style={{
                      animationDuration: `${duration}ms`,
                      animationTimingFunction: easing,
                    }}
                    aria-hidden="true"
                  >
                    {motion.sample}
                  </span>
                  <SekundaerKnopf
                    className="sg-motion__go"
                    onClick={() => setMotionTick((value) => value + 1)}
                  >
                    <Icon name="play" size={16} />
                    Abspielen
                  </SekundaerKnopf>
                </div>
              </article>
            );
          })}
        </div>
      </Section>

      <Section
        id="ablaeufe"
        title="Abläufe"
        intro="Bewegung ist eingebaut, nicht nur ein Token: Karte, Dialog, Bereichswechsel, Zahl und Erfolg laufen hier echt."
      >
        <div className="sg-grid sg-grid--motiondemos">
          <article className="sg-item">
            <ItemHead name="Karte öffnen" className="Karte · .hb-card · 240 ms" />
            <div className="sg-preview sg-stack">
              <div data-demo="card">
                <Karte key={cardKey} className="sg-demo-card">
                  <p className="sg-preview__kicker">Karte</p>
                  <p className="sg-preview__title">Öffnet in 240 ms</p>
                  <p className="sg-text">Weich aus dem Licht, ohne Sprung.</p>
                </Karte>
              </div>
              <SekundaerKnopf
                data-demo-trigger="card"
                onClick={() => setCardKey((value) => value + 1)}
              >
                <Icon name="refresh" size={18} /> Karte öffnen
              </SekundaerKnopf>
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Dialog" className="Dialog · .hb-dialog · 240 ms" />
            <div className="sg-preview sg-stack">
              <p className="sg-text">Der Dialog öffnet als Overlay mit derselben ruhigen Bewegung.</p>
              <SekundaerKnopf data-demo-trigger="dialog" onClick={() => setDemoDialogOpen(true)}>
                <Icon name="info" size={18} /> Dialog öffnen
              </SekundaerKnopf>
              <Dialog
                overlay
                open={demoDialogOpen}
                onClose={() => setDemoDialogOpen(false)}
                title="Wirklich löschen?"
                actions={
                  <>
                    <SekundaerKnopf onClick={() => setDemoDialogOpen(false)}>Abbrechen</SekundaerKnopf>
                    <PrimaerKnopf onClick={() => setDemoDialogOpen(false)}>Löschen</PrimaerKnopf>
                  </>
                }
              >
                Diese Rückfrage öffnet in 240 ms und schließt ohne Nachschwingen.
              </Dialog>
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Bereichswechsel" className="Leiste · .hb-view-enter · 380 ms" />
            <div className="sg-preview sg-stack">
              <Leiste
                ariaLabel="Bereichswechsel"
                value={area}
                onSelect={setArea}
                items={[
                  { id: "a", label: "Bereich A", symbol: "sun" },
                  { id: "b", label: "Bereich B", symbol: "moon" },
                ]}
              />
              <div
                className="hb-view-enter sg-demo-area"
                data-demo="section"
                key={area}
                aria-live="polite"
              >
                <p className="sg-preview__title">
                  <Icon name={area === "a" ? "sun" : "moon"} size={20} variant="filled" />
                  {area === "a" ? " Bereich A" : " Bereich B"}
                </p>
                <p className="sg-text">Der Bereich blendet in 380 ms weich über.</p>
              </div>
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Zahl zählt hoch" className="Zahlenanzeige · .hb-number · 500 ms" />
            <div className="sg-preview sg-stack">
              <div data-demo="number">
                <Zahlenanzeige
                  key={numberKey}
                  label="Taler"
                  value={taler}
                  startFrom={talerStart}
                  unit="Taler"
                  size="section"
                  animateKey={numberKey}
                />
              </div>
              <SekundaerKnopf
                data-demo-trigger="number"
                onClick={() => {
                  setTalerStart(0);
                  setNumberKey((value) => value + 1);
                }}
              >
                <Icon name="play" size={18} /> Zahl neu zählen
              </SekundaerKnopf>
            </div>
          </article>

          <article className="sg-item sg-item--wide">
            <ItemHead name="Erfolg" className="Erfolg · Taler hochzählen + Aufgabenzeile zuklappen" />
            <div className="sg-preview sg-stack">
              <div data-demo="success">
                <Aufgabenzeile
                  key={taskKey}
                  title="Küche aufräumen"
                  meta="Küche · diese Woche · Nico"
                  status={taskDone ? "erledigt" : "offen"}
                  points={2}
                  collapsible
                  collapsed={taskDone}
                />
              </div>
              <div className="sg-row sg-row--between">
                <div data-demo="success-number">
                  <Zahlenanzeige
                    key={`${taskKey}-${taler}`}
                    label="Erfolg"
                    value={taler}
                    startFrom={talerStart}
                    unit="Taler"
                    size="mobile"
                    animateKey={`${taskKey}-${taler}`}
                  />
                </div>
                {taskDone ? (
                  <Erfolg title="Erledigt." text="+3 Taler gutgeschrieben." symbol="trophy" />
                ) : null}
              </div>
              <div className="sg-row">
                {!taskDone ? (
                  <PrimaerKnopf
                    data-demo-trigger="success"
                    onClick={() => {
                      setTalerStart(12);
                      setTaler(15);
                      setTaskDone(true);
                    }}
                  >
                    <Icon name="check" size={18} /> Aufgabe erledigen
                  </PrimaerKnopf>
                ) : (
                  <SekundaerKnopf
                    data-demo-trigger="success-reset"
                    onClick={() => {
                      setTalerStart(15);
                      setTaler(12);
                      setTaskDone(false);
                      setTaskKey((value) => value + 1);
                    }}
                  >
                    <Icon name="refresh" size={18} /> Zurücksetzen
                  </SekundaerKnopf>
                )}
              </div>
            </div>
          </article>
        </div>
      </Section>

      <Section
        id="komponenten"
        title="Komponenten"
        intro="Zwölf Bausteine, ein Aussehen. Jeder trägt seinen Code-Namen direkt daneben."
      >
        <div className="sg-grid">
          <article className="sg-item">
            <ItemHead name="Karte" className=".hb-card" />
            <div className="sg-preview">
              <Karte>
                <p className="sg-preview__kicker">Wochenziel</p>
                <p className="sg-preview__title">Gemeinsam 20 Punkte</p>
                <p className="sg-text">
                  Eine ruhige Fläche für Inhalt, mit Lichtkante und weichem Schatten.
                </p>
              </Karte>
            </div>
          </article>

          <article className="sg-item sg-item--wide">
            <ItemHead name="Aufgabenzeile" className=".hb-taskrow" />
            <div className="sg-preview sg-stack">
              <Aufgabenzeile
                title="Kühlschrank auswischen"
                meta="Küche · diese Woche · Nico"
                status="offen"
                points={2}
              />
              <Aufgabenzeile
                title="Bad putzen"
                meta="Bad · erledigt heute · Selina"
                status="erledigt"
                points={3}
              />
              <Aufgabenzeile
                title="Müll rausstellen"
                meta="Flur · überfällig seit 2 Tagen"
                status="ueberfaellig"
                points={1}
              />
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Personen-Chip" className=".hb-person" />
            <div className="sg-preview sg-row">
              <PersonenChip name="Nico" role="Admin" />
              <PersonenChip name="Selina" role="Familie" />
              <PersonenChip name="Gast" role="Gast" inactive />
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Primärknopf" className="PrimaerKnopf · .hb-btn--primary" />
            <div className="sg-preview sg-row">
              <PrimaerKnopf>Speichern</PrimaerKnopf>
              <PrimaerKnopf disabled>Gesperrt</PrimaerKnopf>
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Sekundärknopf" className=".hb-btn--secondary" />
            <div className="sg-preview sg-row">
              <SekundaerKnopf>Abbrechen</SekundaerKnopf>
              <SekundaerKnopf disabled>Gesperrt</SekundaerKnopf>
            </div>
          </article>

          <article className="sg-item sg-item--wide">
            <ItemHead name="Zahlenanzeige" className=".hb-number" />
            <div className="sg-preview sg-numbers">
              <Zahlenanzeige label="Handy" value={12} unit="Punkte" size="mobile" animateKey={motionTick} />
              <Zahlenanzeige label="Bereich" value={100} unit="Taler" size="section" />
              <Zahlenanzeige label="TV Titel" value={56} unit="px" size="tv" />
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Leiste" className=".hb-bar" />
            <div className="sg-preview">
              <Leiste
                ariaLabel="Beispiel-Leiste"
                value={tab}
                onSelect={setTab}
                items={[
                  { id: "heute", label: "Heute", symbol: "home" },
                  { id: "woche", label: "Woche", symbol: "calendar" },
                  { id: "mehr", label: "Mehr", symbol: "list" },
                ]}
              />
              <p className="sg-text">Aktiv: {tab}</p>
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Fokusring" className=".hb-focusring" />
            <div className="sg-preview">
              <Fokusring />
              <p className="sg-text">Mit Tab fokussieren: 3 px Messing, 4 px Abstand.</p>
            </div>
          </article>

          <article className="sg-item sg-item--wide">
            <ItemHead name="Dialog" className=".hb-dialog" />
            <div className="sg-preview sg-stack">
              <Dialog
                title="Aufgabe löschen?"
                actions={
                  <>
                    <SekundaerKnopf>Abbrechen</SekundaerKnopf>
                    <PrimaerKnopf>Löschen</PrimaerKnopf>
                  </>
                }
              >
                Die Aufgabe wird nicht sofort gelöscht. Du kannst sie wiederherstellen.
              </Dialog>
              <div className="sg-row">
                <SekundaerKnopf onClick={() => setDialogOpen(true)}>
                  Dialog als Overlay öffnen
                </SekundaerKnopf>
              </div>
              <Dialog
                overlay
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title="Wirklich löschen?"
                actions={
                  <>
                    <SekundaerKnopf onClick={() => setDialogOpen(false)}>Abbrechen</SekundaerKnopf>
                    <PrimaerKnopf onClick={() => setDialogOpen(false)}>Löschen</PrimaerKnopf>
                  </>
                }
              >
                Diese Rückfrage nutzt denselben Dialog wie die Vorschau.
              </Dialog>
            </div>
          </article>

          <article className="sg-item sg-item--wide">
            <ItemHead name="Fortschritt" className=".hb-progress" />
            <div className="sg-preview sg-stack">
              <Fortschritt value={40} label="Woche" tone="brass" />
              <Fortschritt value={72} label="Erledigt" tone="success" />
              <Fortschritt value={20} max={60} label="Warnung" tone="warning" />
            </div>
          </article>

          <article className="sg-item">
            <ItemHead name="Symbolknopf" className=".hb-iconbtn" />
            <div className="sg-preview sg-row">
              <Symbolknopf symbol="plus" label="Hinzufügen" />
              <Symbolknopf symbol="edit" label="Bearbeiten" variant="solid" />
              <Symbolknopf symbol="trash" label="Löschen" size="lg" />
              <Symbolknopf symbol="close" label="Schließen" disabled />
            </div>
          </article>
        </div>
      </Section>

      <Section
        id="zustaende"
        title="Zustände"
        intro="Laden, Leer, Fehler und Erfolg sagen ruhig, was los ist, und bieten einen Weg an."
      >
        <div className="sg-states">
          <article className="sg-item">
            <ItemHead name="Laden" className=".hb-state--loading" />
            <Laden label="Wird geladen …" />
          </article>
          <article className="sg-item">
            <ItemHead name="Leer" className=".hb-state--empty" />
            <Leer
              title="Noch nichts offen."
              text="Neue Aufgaben trägst du am Handy ein."
              action={<SekundaerKnopf>Zur Aufgabe</SekundaerKnopf>}
            />
          </article>
          <article className="sg-item">
            <ItemHead name="Fehler" className=".hb-state--error" />
            <Fehler
              title="Das hat nicht geklappt."
              text="Die Verbindung fehlt. Deine Eingabe bleibt erhalten."
              action={<SekundaerKnopf>Neu versuchen</SekundaerKnopf>}
            />
          </article>
          <article className="sg-item">
            <ItemHead name="Erfolg" className=".hb-state--success" />
            <Erfolg title="Gespeichert." text="Die Änderung gilt sofort für alle." />
          </article>
        </div>
      </Section>

      <Section
        id="symbole"
        title="Symbole"
        intro="Vierzig eigene Zeichnungen im 24er-Raster, 2 px Strich, runde Enden. Drei Varianten: Linie, gefüllt für Aktiv/Fokus am TV und klein mit 14 px im Text. Keine Emojis, keine fremden Bilder."
      >
        <div className="sg-symbols">
          {ICON_NAMES.map((name) => (
            <article className="sg-symbol" key={name} data-symbol={name}>
              <div className="sg-symbol__variants">
                <span className="sg-symbol__variant" data-variant="line" title="Linie">
                  <Icon name={name} variant="line" size={28} />
                  <span className="sg-symbol__label">Linie</span>
                </span>
                <span className="sg-symbol__variant" data-variant="filled" title="Gefüllt">
                  <Icon name={name} variant="filled" size={28} />
                  <span className="sg-symbol__label">Gefüllt</span>
                </span>
                <span className="sg-symbol__variant" data-variant="small" title="Klein 14 px">
                  <Icon name={name} variant="small" />
                  <span className="sg-symbol__label">Klein</span>
                </span>
              </div>
              <strong className="sg-symbol__name">{name}</strong>
              <span className="sg-symbol__meaning">{ICON_LABELS[name]}</span>
              <code className="sg-code">Icon name=&quot;{name}&quot;</code>
            </article>
          ))}
        </div>
      </Section>
    </div>
  );
}
