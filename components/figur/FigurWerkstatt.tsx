"use client";

/**
 * Figuren-Werkstatt (Welle W3): 3D-Vorschau oben, Kategorien und Regler
 * unten, mit einem Daumen bedienbar. Neun Kopf-Regler und zwei Körper-Regler
 * (-1..1, Schritt 0,05), Wechselteile, zwölf Grundgesichter, Zufall und der
 * Foto-Vorschlag. Das Foto verlässt das Gerät nie: es wird nur in ein kleines
 * Canvas gezeichnet, ausgelesen und danach verworfen. Ein Tipp auf
 * „Rückgängig“ stellt die Figur von vorher wieder her, ohne Nachfrage.
 */
import { useRef, useState } from "react";
import FigurAnzeige from "@/components/figur/FigurAnzeige";
import FigurSvg from "@/components/figur/FigurSvg";
import {
  BAERTE,
  BRILLEN,
  FRISUREN,
  GRUNDGESICHTER,
  HAARFARBEN,
  HOSENFARBEN,
  KEIN_BART,
  KEINE_BRILLE,
  KLEIDUNGSFARBEN,
  KOERPER_REGELN,
  KOPF_REGELN,
  MUSTER,
  OBERTEILE,
  POSEN,
  SCHUHFARBEN,
  analysiereFoto,
  parseFigur,
  poseLabel,
  serialisiereFigur,
  wendeFotoVorschlagAn,
  zufallsFigur,
  type FigurTeile,
  type FigurWerte,
  type KoerperReglerId,
  type KopfReglerId,
  type PoseId,
} from "@/lib/figur";

type Kategorie = "gesicht" | "koerper" | "haare" | "bart" | "brille" | "kleidung" | "gesichter" | "foto";

const KATEGORIEN: readonly { id: Kategorie; label: string }[] = [
  { id: "gesicht", label: "Gesicht" },
  { id: "koerper", label: "Körper" },
  { id: "haare", label: "Haare" },
  { id: "bart", label: "Bart" },
  { id: "brille", label: "Brille" },
  { id: "kleidung", label: "Kleidung" },
  { id: "gesichter", label: "Grundgesichter" },
  { id: "foto", label: "Foto" },
];

function wertText(wert: number): string {
  const text = Math.abs(wert).toFixed(2).replace(".", ",");
  return `${wert > 0 ? "+" : wert < 0 ? "−" : ""}${text}`;
}

async function ladeBild(datei: File): Promise<{
  quelle: CanvasImageSource;
  breite: number;
  hoehe: number;
  schliessen: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(datei);
    return { quelle: bitmap, breite: bitmap.width, hoehe: bitmap.height, schliessen: () => bitmap.close() };
  }
  const url = URL.createObjectURL(datei);
  try {
    const bild = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Bild nicht lesbar"));
      element.src = url;
    });
    return { quelle: bild, breite: bild.naturalWidth, hoehe: bild.naturalHeight, schliessen: () => URL.revokeObjectURL(url) };
  } catch (fehler) {
    URL.revokeObjectURL(url);
    throw fehler;
  }
}

export interface FigurWerkstattProps {
  initial: FigurWerte;
  initialName?: string;
  personId?: string;
  code?: string;
  backHref: string;
  heading: string;
  action: (formData: FormData) => Promise<void>;
  zeigeName?: boolean;
}

export default function FigurWerkstatt({
  initial,
  initialName = "",
  personId = "",
  code = "",
  backHref,
  heading,
  action,
  zeigeName = false,
}: FigurWerkstattProps) {
  const [figur, setFigur] = useState<FigurWerte>(() => parseFigur(initial));
  const [name, setName] = useState(initialName);
  const [kategorie, setKategorie] = useState<Kategorie>("gesicht");
  const [pose, setPose] = useState<PoseId>("stehen");
  const [vorher, setVorher] = useState<FigurWerte | null>(null);
  const fotoRef = useRef<HTMLInputElement>(null);

  function setKopf(id: KopfReglerId, wert: number) {
    setVorher(null);
    setFigur((alt) => ({ ...alt, kopf: { ...alt.kopf, [id]: wert } }));
  }

  function setKoerper(id: KoerperReglerId, wert: number) {
    setVorher(null);
    setFigur((alt) => ({ ...alt, koerper: { ...alt.koerper, [id]: wert } }));
  }

  function setTeil<K extends keyof FigurTeile>(key: K, wert: FigurTeile[K]) {
    setVorher(null);
    setFigur((alt) => ({ ...alt, teile: { ...alt.teile, [key]: wert } }));
  }

  function zufall() {
    setVorher(null);
    setFigur(zufallsFigur());
  }

  function presetUebernehmen(id: string) {
    const preset = GRUNDGESICHTER.find((entry) => entry.id === id);
    if (!preset) return;
    setVorher(null);
    setFigur(parseFigur(preset.werte));
  }

  async function fotoGewaehlt(event: React.ChangeEvent<HTMLInputElement>) {
    const datei = event.target.files?.[0];
    event.target.value = "";
    if (!datei) return;
    let bild: Awaited<ReturnType<typeof ladeBild>> | null = null;
    try {
      bild = await ladeBild(datei);
      const kante = 96;
      const canvas = document.createElement("canvas");
      canvas.width = kante;
      canvas.height = kante;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      const seite = Math.min(bild.breite, bild.hoehe);
      const sx = (bild.breite - seite) / 2;
      const sy = (bild.hoehe - seite) / 2;
      ctx.drawImage(bild.quelle, sx, sy, seite, seite, 0, 0, kante, kante);
      const daten = ctx.getImageData(0, 0, kante, kante);
      // Bildpunkte danach leeren – das Foto bleibt nie im Zustand oder Speicher.
      ctx.clearRect(0, 0, kante, kante);
      const vorschlag = analysiereFoto({ breite: kante, hoehe: kante, pixel: daten.data });
      setVorher(figur);
      setFigur((alt) => wendeFotoVorschlagAn(alt, vorschlag));
    } catch {
      // Unlesbares Bild: still nichts ändern, kein Fehlerdialog.
    } finally {
      bild?.schliessen();
    }
  }

  function rueckgaengig() {
    if (!vorher) return;
    setFigur(vorher);
    setVorher(null);
    if (fotoRef.current) fotoRef.current.value = "";
  }

  function reglerFeld(regler: (typeof KOPF_REGELN)[number] | (typeof KOERPER_REGELN)[number], wert: number, onChange: (wert: number) => void) {
    return (
      <label key={regler.id} className="fw-regler" data-regler={regler.id}>
        <span className="fw-regler__kopf">
          <span className="fw-regler__name">{regler.label}</span>
          <output className="fw-regler__wert">{wertText(wert)}</output>
        </span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.05}
          value={wert}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-label={regler.label}
          aria-valuetext={wertText(wert)}
        />
        <span className="fw-regler__enden" aria-hidden="true">
          <span>{regler.links}</span>
          <span>{regler.rechts}</span>
        </span>
      </label>
    );
  }

  function optionButton(key: string, label: string, aktiv: boolean, onClick: () => void, extra?: React.ReactNode, daten?: Record<string, string>) {
    return (
      <button
        key={key}
        type="button"
        className={aktiv ? "fw-opt is-selected" : "fw-opt"}
        aria-pressed={aktiv}
        onClick={onClick}
        {...daten}
      >
        {extra}
        <span>{label}</span>
      </button>
    );
  }

  function farbButton(key: string, label: string, farbe: string, aktiv: boolean, onClick: () => void, gruppe: string) {
    return optionButton(
      key,
      label,
      aktiv,
      onClick,
      <span className="fw-swatch" style={{ background: farbe }} aria-hidden="true" />,
      { "data-opt": gruppe, "data-wert": key },
    );
  }

  return (
    <form action={action} className="fw" data-figur-werkstatt="">
      <input type="hidden" name="figur" value={serialisiereFigur(figur)} />
      {personId ? <input type="hidden" name="person" value={personId} /> : null}
      {code ? <input type="hidden" name="code" value={code} /> : null}

      <header className="fw__kopf">
        <h1 className="fw__titel">{heading}</h1>
        {zeigeName ? (
          <label className="fw__name">
            <span>Name</span>
            <input
              type="text"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              autoComplete="off"
              aria-label="Name"
            />
          </label>
        ) : null}
      </header>

      <section className="fw__buehne" aria-label="Vorschau">
        <FigurAnzeige
          figur={figur}
          pose={pose}
          className="fw__figur"
          label={`Vorschau deiner Figur, Pose ${poseLabel(pose)}`}
        />
        <div className="fw__posen" role="group" aria-label="Pose">
          {POSEN.map((eintrag) => (
            <button
              key={eintrag.id}
              type="button"
              className={pose === eintrag.id ? "fw-pose is-selected" : "fw-pose"}
              aria-pressed={pose === eintrag.id}
              onClick={() => setPose(eintrag.id)}
              data-pose={eintrag.id}
            >
              {eintrag.label}
            </button>
          ))}
        </div>
      </section>

      <div className="fw__leiste">
        <div className="fw__tabs" role="tablist" aria-label="Kategorien">
          {KATEGORIEN.map((eintrag) => (
            <button
              key={eintrag.id}
              type="button"
              role="tab"
              aria-selected={kategorie === eintrag.id}
              className={kategorie === eintrag.id ? "fw-tab is-selected" : "fw-tab"}
              onClick={() => setKategorie(eintrag.id)}
              data-kategorie-btn={eintrag.id}
            >
              {eintrag.label}
            </button>
          ))}
        </div>
        <button type="button" className="fw-btn fw-btn--zufall" onClick={zufall} data-zufall="">
          Zufall
        </button>
      </div>

      <section className="fw__panel" role="tabpanel" aria-label={KATEGORIEN.find((e) => e.id === kategorie)?.label} data-kategorie={kategorie}>
        {kategorie === "gesicht"
          ? KOPF_REGELN.map((regler) => reglerFeld(regler, figur.kopf[regler.id], (wert) => setKopf(regler.id, wert)))
          : null}

        {kategorie === "koerper"
          ? KOERPER_REGELN.map((regler) => reglerFeld(regler, figur.koerper[regler.id], (wert) => setKoerper(regler.id, wert)))
          : null}

        {kategorie === "haare" ? (
          <>
            <h2 className="fw__unter">Frisur</h2>
            <div className="fw__grid">
              {FRISUREN.map((teil) =>
                optionButton(
                  teil.id,
                  teil.label,
                  figur.teile.frisur === teil.id,
                  () => setTeil("frisur", teil.id),
                  null,
                  { "data-opt": "frisur", "data-wert": teil.id },
                ),
              )}
            </div>
            <h2 className="fw__unter">Haarfarbe</h2>
            <div className="fw__grid">
              {HAARFARBEN.map((farbe) =>
                farbButton(farbe.id, farbe.label, farbe.farbe, figur.teile.haarfarbe === farbe.id, () => setTeil("haarfarbe", farbe.id), "haarfarbe"),
              )}
            </div>
          </>
        ) : null}

        {kategorie === "bart" ? (
          <>
            <h2 className="fw__unter">Bart</h2>
            <div className="fw__grid">
              {[{ id: KEIN_BART, label: "Kein Bart" }, ...BAERTE.map((entry) => ({ id: entry.id, label: entry.label }))].map((teil) =>
                optionButton(
                  teil.id,
                  teil.label,
                  figur.teile.bart === teil.id,
                  () => setTeil("bart", teil.id),
                  null,
                  { "data-opt": "bart", "data-wert": teil.id },
                ),
              )}
            </div>
          </>
        ) : null}

        {kategorie === "brille" ? (
          <>
            <h2 className="fw__unter">Brille</h2>
            <div className="fw__grid">
              {[{ id: KEINE_BRILLE, label: "Keine" }, ...BRILLEN.map((entry) => ({ id: entry.id, label: entry.label }))].map((teil) =>
                optionButton(
                  teil.id,
                  teil.label,
                  figur.teile.brille === teil.id,
                  () => setTeil("brille", teil.id),
                  null,
                  { "data-opt": "brille", "data-wert": teil.id },
                ),
              )}
            </div>
          </>
        ) : null}

        {kategorie === "kleidung" ? (
          <>
            <h2 className="fw__unter">Oberteil</h2>
            <div className="fw__grid">
              {OBERTEILE.map((teil) =>
                optionButton(teil.id, teil.label, figur.teile.oberteil === teil.id, () => setTeil("oberteil", teil.id), null, {
                  "data-opt": "oberteil",
                  "data-wert": teil.id,
                }),
              )}
            </div>
            <h2 className="fw__unter">Farbe</h2>
            <div className="fw__grid">
              {KLEIDUNGSFARBEN.map((farbe) =>
                farbButton(farbe.id, farbe.label, farbe.farbe, figur.teile.oberfarbe === farbe.id, () => setTeil("oberfarbe", farbe.id), "oberfarbe"),
              )}
            </div>
            <h2 className="fw__unter">Muster</h2>
            <div className="fw__grid">
              {MUSTER.map((muster) =>
                optionButton(muster.id, muster.label, figur.teile.muster === muster.id, () => setTeil("muster", muster.id), null, {
                  "data-opt": "muster",
                  "data-wert": muster.id,
                }),
              )}
            </div>
            <h2 className="fw__unter">Hose</h2>
            <div className="fw__grid">
              {HOSENFARBEN.map((farbe) =>
                farbButton(farbe.id, farbe.label, farbe.farbe, figur.teile.hose === farbe.id, () => setTeil("hose", farbe.id), "hose"),
              )}
            </div>
            <h2 className="fw__unter">Schuhe</h2>
            <div className="fw__grid">
              {SCHUHFARBEN.map((farbe) =>
                farbButton(farbe.id, farbe.label, farbe.farbe, figur.teile.schuhe === farbe.id, () => setTeil("schuhe", farbe.id), "schuhe"),
              )}
            </div>
          </>
        ) : null}

        {kategorie === "gesichter" ? (
          <>
            <h2 className="fw__unter">Grundgesichter</h2>
            <div className="fw__grid fw__grid--gesichter">
              {GRUNDGESICHTER.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="fw-gesicht"
                  onClick={() => presetUebernehmen(preset.id)}
                  data-preset={preset.id}
                  aria-label={`Grundgesicht ${preset.name}`}
                >
                  <span className="fw-gesicht__bild" aria-hidden="true">
                    <FigurSvg figur={preset.werte} />
                  </span>
                  <span className="fw-gesicht__name">{preset.name}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {kategorie === "foto" ? (
          <>
            <h2 className="fw__unter">Foto-Vorschlag</h2>
            <label className="fw-btn fw-btn--foto" htmlFor="fw-foto">
              Foto wählen
            </label>
            <input
              ref={fotoRef}
              id="fw-foto"
              className="fw-datei"
              type="file"
              accept="image/*"
              capture="user"
              onChange={fotoGewaehlt}
              data-foto=""
            />
            {vorher ? (
              <button type="button" className="fw-btn fw-btn--undo" onClick={rueckgaengig} data-undo="">
                Rückgängig
              </button>
            ) : null}
            <p className="fw-hinweis">Bleibt auf diesem Gerät.</p>
          </>
        ) : null}
      </section>

      <div className="fw__aktionen">
        <a className="fw-link" href={backHref}>
          Zurück
        </a>
        <button type="submit" className="fw-btn fw-btn--primary" data-speichern="">
          Speichern
        </button>
      </div>
    </form>
  );
}
