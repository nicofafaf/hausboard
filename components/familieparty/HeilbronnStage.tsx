"use client";

import type { FamilyMinigameTvView } from "@/lib/familieparty/minigames/types";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

/**
 * Die gemeinsame Bühne der sechs Heilbronn-Spiele. Jede Szene zeigt eine
 * eigene Silhouette und darunter den Stand aller Personen. Farbe ist nie das
 * einzige Signal: Jede Zeile trägt Wert und Status als Text.
 */
export default function HeilbronnStage({ view }: { view: FamilyMinigameTvView }) {
  const s = sFuer(useSprache());
  const scene = view.scene;
  if (!scene) return null;

  return (
    <section className={`hb-stage hb-stage--${scene.kind}`} aria-label={scene.headline}>
      <header className="hb-stage__head">
        <div>
          <h3>{s(scene.headline)}</h3>
          <p>{s(scene.caption)}</p>
        </div>
        {scene.roundLabel ? <span className="hb-stage__round">{s(scene.roundLabel)}</span> : null}
      </header>

      <div className="hb-stage__visual">
        {scene.kind === "zweirad" ? (
          <>
            <div className="hb-road" aria-hidden>
              <span className="hb-road__line" />
              <span className="hb-road__part hb-road__part--a">{s("Kurbelwelle")}</span>
              <span className="hb-road__part hb-road__part--b">{s("Kolben")}</span>
              <span className="hb-road__part hb-road__part--c">{s("Kette")}</span>
            </div>
            <div className="hb-gauge" aria-label={s("Drehzahl {x} Prozent", { x: Math.round(scene.progress) })}>
              <span className="hb-gauge__band" style={{ left: `${scene.markPercent ?? 68}%` }} />
              <span className="hb-gauge__needle" style={{ transform: `rotate(${scene.progress * 1.8 - 90}deg)` }} />
              <b>{Math.round(scene.progress)}</b>
            </div>
          </>
        ) : null}

        {scene.kind === "schleuse" ? (
          <div className="hb-water" aria-hidden>
            <span className="hb-water__mark" style={{ bottom: `${scene.markPercent ?? 68}%` }}>
              {s("Marke")} {Math.round(scene.markPercent ?? 68)} %
            </span>
            <span className="hb-water__gate hb-water__gate--left" style={{ height: `${Math.max(20, scene.progress)}%` }} />
            <span className="hb-water__gate hb-water__gate--right" style={{ height: `${Math.max(20, scene.progress)}%` }} />
            {scene.rows.map((row) => (
              <span key={row.playerId} className="hb-water__tank">
                <span className="hb-water__fill" style={{ height: `${row.percent}%` }} />
              </span>
            ))}
          </div>
        ) : null}

        {scene.kind === "glocken" ? (
          <div className="hb-bell" aria-hidden>
            <span className="hb-bell__tower" />
            <span className="hb-bell__body" />
            <span
              className="hb-bell__clapper"
              style={{ transform: `rotate(${(scene.progress / 100) * 90 - 45}deg)` }}
            />
            <span className="hb-bell__sound">{scene.roundLabel}</span>
          </div>
        ) : null}

        {scene.kind === "boot" ? (
          <div className="hb-river" aria-hidden>
            {[0, 1, 2].map((lane) => (
              <span key={lane} className="hb-river__lane">
                <b>{s("Bahn {n}", { n: lane + 1 })}</b>
              </span>
            ))}
            {(scene.hazards ?? []).map((hazard) => (
              <span
                key={hazard.id}
                className="hb-river__hazard"
                style={{ left: `${hazard.percent}%`, top: `${18 + hazard.lane * 28}%` }}
              >
                ◆
              </span>
            ))}
            {scene.rows.map((row) => (
              <span
                key={row.playerId}
                className={`hb-river__boat is-${row.tone}`}
                style={{ left: `${Math.max(2, row.percent)}%`, top: `${18 + (row.lane ?? 1) * 28}%` }}
              >
                ▲
              </span>
            ))}
          </div>
        ) : null}

        {scene.kind === "turm" && scene.image ? (
          <figure className="hb-view">
            <img src={scene.image.src} alt={scene.image.alt} />
            <figcaption>{s("Aussicht aus dem Neckarturm")}</figcaption>
            <span className="hb-view__frame" aria-hidden />
          </figure>
        ) : null}

        {scene.kind === "labor" ? (
          <div className="hb-lab" aria-hidden>
            <span className="hb-lab__target" style={{ background: scene.targetColor ?? "#9aa3ad" }}>
              Ziel
            </span>
            <span className="hb-lab__plus">+</span>
            <span className="hb-lab__backdrop">
              <span style={{ background: scene.rows[0]?.color ?? "#9aa3ad" }} />
            </span>
            <span className="hb-lab__caption">{s("Gelb und Blau mischen")}</span>
          </div>
        ) : null}
      </div>

      <ul className="hb-stage__rows">
        {scene.rows.map((row) => (
          <li key={row.playerId} className={`hb-row is-${row.tone}`}>
            <span className="hb-row__top">
              <strong>{row.name}</strong>
              <b>{s(row.value)}</b>
            </span>
            <span className="hb-row__track">
              <span style={{ width: `${row.percent}%` }} />
              {scene.kind === "schleuse" ? (
                <i style={{ left: `${scene.markPercent ?? 68}%` }} aria-label={s("Marke")} />
              ) : null}
            </span>
            <span className="hb-row__status">{s(row.status)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
