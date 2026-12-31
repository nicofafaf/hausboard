"use client";

/**
 * Siegesbild der Brettrunde: Siegerfigur groß und ruhig (3D mit SVG-Rückfall),
 * Name, Punktestand aller Figuren als Rangliste und die drei klaren Wege
 * „Nochmal“, „Zur Lobby“ und „Lobby schließen“. Läuft auch ohne WebGL und
 * bedient sich per Pfeiltasten, OK/Enter oder Klick.
 */
import { useEffect, useRef } from "react";
import AvatarFigure from "@/components/avatar/AvatarFigure";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import { activityFarbeInfo, activityFigurSeed } from "@/lib/activity/figuren";
import type { PublicActivityPlayer, PublicActivityState } from "@/lib/activity/engine";
import { siegRangliste } from "@/lib/activity/sieg-rang";
import { BrettFigur } from "./BrettSymbole";

function punkteText(punkte: number): string {
  return punkte === 1 ? "1 Punkt" : `${punkte} Punkte`;
}

export default function ActivityBrettSieg({
  room,
  onNochmal,
  onZurLobby,
  onClose,
  busy = false,
  error = null,
}: {
  room: PublicActivityState;
  onNochmal: () => void;
  onZurLobby: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sieger: PublicActivityPlayer | null = room.winnerPlayerId
    ? (room.players.find((player) => player.id === room.winnerPlayerId) ?? null)
    : null;
  // Sieger oben (fett), danach die übrigen Figuren nach Punkten absteigend.
  const rangliste = siegRangliste(room.players, room.winnerPlayerId);
  const nameFuer = (id: string | null | undefined): string =>
    room.players.find((player) => player.id === id)?.name ?? "–";
  const meistRichtigId = Object.entries(room.stats?.correctByPlayer ?? {}).sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0];
  const meistRichtig = meistRichtigId ? (room.stats?.correctByPlayer[meistRichtigId] ?? 0) : 0;
  const schnellsteSek =
    room.stats?.fastestTurnMs !== null && room.stats?.fastestTurnMs !== undefined
      ? (room.stats.fastestTurnMs / 1000).toFixed(1).replace(".", ",")
      : null;

  // Fokus liegt auf „Nochmal“; Links/Rechts wechselt, OK/Enter löst aus.
  useEffect(() => {
    const buttons = () => [
      ...(rootRef.current?.querySelectorAll<HTMLButtonElement>("[data-sieg-focus]") ?? []),
    ];
    const start = rootRef.current?.querySelector<HTMLButtonElement>("[data-act-sieg-nochmal]");
    start?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown"
      ) {
        const list = buttons();
        if (list.length === 0) return;
        const current = list.indexOf(document.activeElement as HTMLButtonElement);
        const step = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
        const next = list[(current + step + list.length) % list.length] ?? list[0];
        next?.focus();
        event.preventDefault();
        return;
      }
      if (event.key === "Enter" || event.key === "OK") {
        const active = document.activeElement as HTMLElement | null;
        if (
          active &&
          rootRef.current?.contains(active) &&
          active.tagName === "BUTTON" &&
          !(active as HTMLButtonElement).disabled
        ) {
          event.preventDefault();
          (active as HTMLButtonElement).click();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [busy]);

  return (
    <div
      className="act-brett act-brett--sieg"
      data-act-tv-phase="ergebnis"
      data-act-brett
      data-act-brett-sieg
      ref={rootRef}
    >
      <div className="act-brett__podestlicht" data-act-podestlicht aria-hidden="true" />
      <header className="act-brett__kopf">
        <div className="act-brett__kopftext">
          <h2>Activity</h2>
          <p>Endstand</p>
        </div>
        {error ? (
          <p className="act-brett__fehler" role="alert">
            {error}
          </p>
        ) : null}
      </header>

      <main className="act-brett__sieg" aria-live="polite">
        <section className="act-brett__siegerblock">
          {sieger ? (
            <>
              <p className="act-brett__siegkicker">Sieger</p>
              <Avatar3dStage
                className="act-brett__siegerbuehne"
                figures={[
                  {
                    id: sieger.id,
                    seed: activityFigurSeed(sieger.figur),
                    clip: "cheer" as const,
                  },
                ]}
                layout="row"
                label={`Siegerfigur ${sieger.name}`}
                fallback={
                  <AvatarFigure
                    seed={activityFigurSeed(sieger.figur)}
                    className="act-brett__siegerfig"
                  />
                }
              />
              <p className="act-brett__sieger" data-act-tv-winner>
                {sieger.name}
              </p>
              <p className="act-brett__siegeransage" data-act-tv-ansage>
                {sieger.name} gewinnt.
              </p>
              {room.schlusszug ? (
                <p className="act-brett__schlusszug" data-act-brett-schlusszug>
                  {room.schlusszug.text}
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p className="act-brett__siegkicker">Ende</p>
              <p className="act-brett__sieger" data-act-tv-winner>
                Partie beendet
              </p>
              <p className="act-brett__siegeransage" data-act-tv-ansage>
                Der Punktestand bleibt stehen.
              </p>
              {room.schlusszug ? (
                <p className="act-brett__schlusszug" data-act-brett-schlusszug>
                  {room.schlusszug.text}
                </p>
              ) : null}
            </>
          )}
        </section>

        <section className="act-brett__rangblock" aria-label="Punktestand" data-act-podest>
          <h3 className="act-brett__ranghead">Podium · Reihenfolge</h3>
          <ol className="act-brett__rangliste act-brett__podium" data-act-sieg-punkte data-act-podium>
            {rangliste.map((player, index) => {
              const farbe = activityFarbeInfo(player.farbe);
              const istSieger = player.id === room.winnerPlayerId;
              const punkte = player.punkte ?? 0;
              return (
                <li
                  key={player.id}
                  className={
                    istSieger
                      ? "act-brett__rang act-brett__rang--sieger"
                      : "act-brett__rang"
                  }
                  data-act-sieg-rang={index + 1}
                  data-act-podium-platz={index < 3 ? index + 1 : undefined}
                  data-act-sieg-name={player.name}
                  data-act-sieg-figur={player.figur}
                  data-act-sieg-farbe={player.farbe}
                  data-act-sieg-punkte-wert={String(punkte)}
                  data-act-sieg-gewinner={istSieger ? "true" : "false"}
                >
                  <span className="act-brett__rangplatz">{index + 1}</span>
                  <BrettFigur farbe={player.farbe} className="act-brett__rangfigur" />
                  <span className="act-brett__rangname">
                    {player.name}
                    <span className="act-brett__rangfarbe">{farbe.label}</span>
                  </span>
                  <strong className="act-brett__rangpunkte">{punkteText(punkte)}</strong>
                </li>
              );
            })}
          </ol>
          <div className="act-brett__mvp" data-act-mvp aria-label="MVP">
            <p>
              <span>Meiste Richtige</span>
              <strong>
                {meistRichtigId ? `${nameFuer(meistRichtigId)} (${meistRichtig})` : "–"}
              </strong>
            </p>
            <p>
              <span>Schnellste Zeit</span>
              <strong>
                {schnellsteSek ? `${nameFuer(room.stats.fastestPlayerId)} (${schnellsteSek} s)` : "–"}
              </strong>
            </p>
            <p>
              <span>Höchstes Risiko</span>
              <strong>
                {room.stats?.highestRisk
                  ? `${nameFuer(room.stats.highestRiskPlayerId)} (${room.stats.highestRisk})`
                  : "–"}
              </strong>
            </p>
          </div>
        </section>
      </main>

      <footer className="act-brett__siegfuss" role="group" aria-label="Nach der Partie">
        <button
          type="button"
          className="act-brett__siegbtn act-brett__siegbtn--primary"
          data-act-sieg-nochmal
          data-act-tv-nochmal
          data-sieg-focus
          disabled={busy}
          onClick={onNochmal}
        >
          Nochmal
        </button>
        <button
          type="button"
          className="act-brett__siegbtn"
          data-act-sieg-lobby
          data-act-tv-zur-lobby
          data-sieg-focus
          disabled={busy}
          onClick={onZurLobby}
        >
          Zur Lobby
        </button>
        <button
          type="button"
          className="act-brett__siegbtn"
          data-act-sieg-close
          data-act-tv-close
          data-sieg-focus
          disabled={busy}
          onClick={onClose}
        >
          Lobby schließen
        </button>
      </footer>
    </div>
  );
}
