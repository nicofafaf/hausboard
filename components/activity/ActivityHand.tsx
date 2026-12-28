"use client";

/**
 * Handy-Seite von Activity: direkt dabei, ohne Einrichtung. Der Begriff steht
 * nur auf dem Handy der darstellenden Person mit Richtig/Weiter. Der TV zeigt
 * Timer, Kategorie, Runde und Punkte und leitet die Lobby.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AvatarFigure from "@/components/avatar/AvatarFigure";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import { ACTIVITY_TEAM_COLOR, type PublicActivityState } from "@/lib/activity/engine";
import {
  ACTIVITY_FARBEN,
  ACTIVITY_FIGUREN,
  ACTIVITY_FIGUR_KEYS,
  activityFarbeInfo,
  activityFigurInfo,
  activityFigurSeed,
  type ActivityFarbe,
  type ActivityFigurKey,
} from "@/lib/activity/figuren";
import { ACTIVITY_CATEGORY_HINT, ACTIVITY_CATEGORY_LABEL } from "@/lib/activity/pool";
import { ACTIVITY_FELD_LABEL, activityFeldTyp } from "@/lib/activity/brett";
import { APP_VERSION_LABEL } from "@/lib/version";
import { useActivityRoom } from "./useActivityRoom";
import ActivityKartenruecken from "./ActivityKartenruecken";

function punktText(points: number): string {
  return `${points} ${points === 1 ? "Punkt" : "Punkte"}`;
}

// Vor dem ersten Bild im Browser gilt die Serverzeit aus dem Raum, damit die
// Anzeige bei der Hydration nicht springt; danach tickt die Uhr.
function useServerClock(serverNow: number): number | null {
  const [bereit, setBereit] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    setBereit(true);
  }, []);
  const offset = useMemo(
    () => (bereit && serverNow > 0 ? serverNow - Date.now() : null),
    [bereit, serverNow],
  );
  useEffect(() => {
    const timer = window.setInterval(() => setTick((value) => value + 1), 200);
    return () => window.clearInterval(timer);
  }, []);
  return offset === null ? null : Date.now() + offset;
}

export default function ActivityHand({
  code,
  initial,
  meId,
}: {
  code: string;
  initial: PublicActivityState;
  meId: string;
}) {
  const { room, setRoom } = useActivityRoom(code, "play", initial);
  const current = room ?? initial;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const claimedTurn = useRef<string | null>(null);
  const serverNow = useServerClock(current.now) ?? current.now;
  const [figurWahl, setFigurWahl] = useState<ActivityFigurKey>(
    () => current.me?.figur ?? ACTIVITY_FIGUR_KEYS[0]!,
  );
  const [farbeWahl, setFarbeWahl] = useState<ActivityFarbe>(
    () => current.me?.farbe ?? "messing",
  );
  const [begriffSichtbar, setBegriffSichtbar] = useState(false);

  // Jede neue Karte beginnt verdeckt: Fremde sollen nicht mitlesen.
  useEffect(() => {
    setBegriffSichtbar(false);
  }, [current.step, current.turnPlayerId, current.term?.id]);

  // Der Server bleibt maßgeblich: wechselt dort Figur oder Farbe, zieht die
  // Auswahl am Handy ruhig nach. Die eigene Wahl davor bleibt unberührt.
  useEffect(() => {
    if (!current.me) return;
    setFigurWahl(current.me.figur);
    setFarbeWahl(current.me.farbe);
  }, [current.me?.figur, current.me?.farbe]);

  const call = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      setPending(true);
      setError(null);
      try {
        const response = await fetch(`/api/activity/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await response.json().catch(() => ({}))) as {
          state?: PublicActivityState;
          error?: string | null;
        };
        if (data.state) setRoom(data.state);
        if (!response.ok) {
          setError(data.error ?? "Das hat nicht geklappt.");
          return false;
        }
        return true;
      } catch {
        setError("Verbindung weg – versuch es noch einmal.");
        return false;
      } finally {
        setPending(false);
      }
    },
    [code, setRoom],
  );

  const me = current.me;
  const inCurrentTeam = me?.inCurrentTeam ?? false;
  const turnKey = `${current.phase}-${current.turnIndex}`;

  // Ist das eigene Team dran und noch niemand hat den Begriff, holt ihn das
  // erste Handy dieses Teams automatisch.
  useEffect(() => {
    if (current.phase !== "spiel" || current.step) {
      claimedTurn.current = null;
      return;
    }
    if (!inCurrentTeam || current.presenter || current.term || pending) return;
    if (claimedTurn.current === turnKey) return;
    claimedTurn.current = turnKey;
    void call({ action: "claim" });
  }, [call, current.phase, current.presenter, current.term, inCurrentTeam, pending, turnKey]);

  // Zuschauer: kein Begriff, keine Punkte, kein Team – nur die ruhige Rolle.
  if (!me) {
    return (
      <main className="act-hand" data-act-spectator data-act-phase="zuschauer">
        <header className="act-hand__head">
          <div>
            <p className="act-hand__eyebrow">Activity</p>
            <p className="act-hand__who">Zuschauer</p>
          </div>
        </header>
        <h1 className="act-hand__title">Du schaust zu</h1>
        <section className="act-hand__block" aria-live="polite">
          <p className="act-hand__value">Dein Platz ist am TV. Der Fernseher schaltet dich wieder als Spieler ein.</p>
        </section>
        {error ? (
          <p className="act-hand__error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="act-hand__version" data-app-version>
          {APP_VERSION_LABEL}
        </p>
      </main>
    );
  }

  const currentTeam = current.teams.find((team) => team.id === current.teamId) ?? null;
  const nextTeam = current.teams.find((team) => team.id === current.nextTeamId) ?? null;
  const myTeam = current.teams.find((team) => team.id === me?.teamId) ?? null;
  const breakSeconds =
    current.phase === "zug_ende" && current.nextAt !== null
      ? Math.max(0, Math.ceil((current.nextAt - serverNow) / 1000))
      : null;

  const lobbySeconds =
    current.phase === "lobby" && current.nextAt !== null
      ? Math.max(0, Math.ceil((current.nextAt - serverNow) / 1000))
      : null;

  const figurInfo = activityFigurInfo(figurWahl);
  const farbeInfo = activityFarbeInfo(farbeWahl);
  const figurSeed = activityFigurSeed(figurWahl);
  const turnPlayer = current.players.find((player) => player.id === current.turnPlayerId) ?? null;
  const zielFeld =
    current.move &&
    (current.step === "laufen" || current.step === "feld" || current.step === "karte" || current.step === "wertung")
      ? current.move.to
      : (me?.feld ?? 0);
  const zielLabel = current.feldart
    ? ACTIVITY_FELD_LABEL[current.feldart]
    : ACTIVITY_FELD_LABEL[activityFeldTyp(zielFeld)];
  const kartenSekunden =
    current.step === "karte" && current.endsAt !== null
      ? Math.max(0, Math.ceil((current.endsAt - serverNow) / 1000))
      : 0;
  const kartenKategorie = current.category ? ACTIVITY_CATEGORY_LABEL[current.category] : null;

  const title =
    current.phase === "lobby"
      ? lobbySeconds !== null
        ? "Gleich geht's los"
        : me?.bereit
          ? "Bereit"
          : "Figur wählen"
      : current.phase === "spiel"
        ? current.step
          ? me?.isTurn
            ? current.step === "risiko"
              ? "Risiko wählen"
              : current.step === "wurf"
                ? "Du bist dran"
                : current.step === "laufen"
                  ? "Dein Wurf läuft"
                  : current.step === "feld"
                    ? "Dein Feld"
                    : current.step === "karte"
                      ? "Dein Begriff"
                      : current.step === "wertung"
                        ? "Richtig?"
                        : "Ereignis"
            : "Wartet"
          : current.term && me?.isPresenter
            ? "Dein Begriff"
            : currentTeam
              ? `${currentTeam.name} ist dran`
              : "Zug läuft"
        : current.phase === "zug_ende"
          ? "Zug vorbei"
          : "Ergebnis";

  return (
    <main className="act-hand" data-act-phase={current.phase}>
      <header className="act-hand__head">
        <div>
          <p className="act-hand__eyebrow">Activity</p>
          <p className="act-hand__who">
            {me ? `${me.name}${myTeam ? ` · ${myTeam.name}` : " · noch kein Team"}` : "Dabei"}
          </p>
        </div>
      </header>

      <h1 className="act-hand__title">{title}</h1>

      {current.phase === "lobby" ? (
        <section
          className="act-hand__pick"
          aria-live="polite"
          data-act-pick
          data-act-ready={me.bereit ? "true" : "false"}
        >
          <div className="act-hand__pickhead">
            <p className="act-hand__pickname" data-act-pick-name>
              {me.name}
            </p>
            <p className="act-hand__pickstatus" data-act-pick-status>
              {lobbySeconds !== null
                ? `Gleich geht es los · in ${lobbySeconds} s`
                : me.bereit
                  ? "Bereit · warte auf die anderen"
                  : "Wähle Figur und Farbe"}
            </p>
          </div>

          <div className="act-hand__avatarwrap">
            <Avatar3dStage
              className="act-hand__avatar"
              figures={[{ id: `figur-${figurWahl}`, seed: figurSeed, clip: "idle" }]}
              layout="row"
              label={`Figur ${figurInfo.label} für ${me.name}`}
              fallback={
                <AvatarFigure
                  seed={figurSeed}
                  className="act-hand__avatarfig"
                  label={`Figur ${figurInfo.label} für ${me.name}`}
                />
              }
            />
            <p className="act-hand__pickmeta" data-act-pick-meta>
              <span
                className="act-hand__pickdot"
                style={{ background: farbeInfo.hex }}
                aria-hidden="true"
              />
              {me.name} · {farbeInfo.label} · Figur {figurInfo.label}
            </p>
          </div>

          <fieldset className="act-hand__picker">
            <legend className="act-hand__pickerlegend">Figur</legend>
            <div className="act-hand__figlist" role="group" aria-label="Figur wählen">
              {ACTIVITY_FIGUREN.map((figur) => {
                const aktiv = figurWahl === figur.key;
                return (
                  <button
                    key={figur.key}
                    type="button"
                    className={
                      aktiv
                        ? "act-hand__figoption act-hand__figoption--aktiv"
                        : "act-hand__figoption"
                    }
                    data-act-figur-option={figur.key}
                    aria-pressed={aktiv}
                    disabled={pending}
                    onClick={() => setFigurWahl(figur.key)}
                  >
                    <AvatarPortrait seed={figur.seed} className="act-hand__figthumb" />
                    <span className="act-hand__figlabel">{figur.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="act-hand__picker">
            <legend className="act-hand__pickerlegend">Farbe</legend>
            <div className="act-hand__farbelist" role="group" aria-label="Farbe wählen">
              {ACTIVITY_FARBEN.map((farbe) => {
                const aktiv = farbeWahl === farbe.key;
                return (
                  <button
                    key={farbe.key}
                    type="button"
                    className={
                      aktiv
                        ? "act-hand__farbeoption act-hand__farbeoption--aktiv"
                        : "act-hand__farbeoption"
                    }
                    data-act-farbe-option={farbe.key}
                    aria-pressed={aktiv}
                    disabled={pending}
                    onClick={() => setFarbeWahl(farbe.key)}
                  >
                    <span
                      className="act-hand__farbeswatch"
                      style={{ background: farbe.hex }}
                      aria-hidden="true"
                    />
                    <span className="act-hand__farbelabel">{farbe.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <button
            type="button"
            className="act-hand__primary act-hand__fertig"
            data-act-figur-fertig
            disabled={pending}
            onClick={() => void call({ action: "figur", figur: figurWahl, farbe: farbeWahl })}
          >
            Fertig
          </button>
        </section>
      ) : null}

      {current.phase === "spiel" && current.step ? (
        <>
          {current.step === "risiko" ? (
            me?.inCurrentTeam ? (
              <section className="act-hand__block act-hand__turncard" data-act-risk-card>
                <p className="act-hand__value" data-act-risk-text>
                  Wähle deine Risikostufe. Sie bestimmt Punkte und Schritte bei Erfolg.
                </p>
                <div className="act-hand__answers">
                  {([3, 4, 5] as const).map((stufe) => (
                    <button
                      key={stufe}
                      type="button"
                      className="act-hand__primary act-hand__answer"
                      data-act-risiko={stufe}
                      disabled={pending}
                      onClick={() => void call({ action: "risiko", risiko: stufe })}
                    >
                      {stufe} Punkte
                    </button>
                  ))}
                </div>
                <p className="act-hand__hint">Der TV zeigt die Stufe groß, der Begriff bleibt bei dir.</p>
              </section>
            ) : (
              <section className="act-hand__block act-hand__turncard" data-act-risk-wait>
                <p className="act-hand__value" data-act-risiko-wait>
                  Wartet. {currentTeam?.name ?? "Das aktive Team"} wählt die Risikostufe.
                </p>
              </section>
            )
          ) : current.step === "karte" ? (
            me?.isTurn ? (
              <section
                className="act-hand__block act-hand__termcard act-hand__karte"
                data-act-turn-card
                data-act-step="karte"
                data-act-karte
                aria-live="polite"
              >
                <div className="act-hand__kartehead">
                  <p className="act-hand__category" data-act-term-category>
                    {kartenKategorie ?? "Karte"}
                  </p>
                  <p
                    className="act-hand__termtimer"
                    data-act-term-timer={String(kartenSekunden)}
                    aria-label={`Noch ${kartenSekunden} Sekunden`}
                  >
                    {kartenSekunden} s
                  </p>
                </div>
                <div
                  className={
                    begriffSichtbar
                      ? "act-hand__kartebody act-hand__kartebody--offen"
                      : "act-hand__kartebody"
                  }
                >
                  {!begriffSichtbar ? (
                    <div
                      className="act-hand__kartenruecken"
                      data-act-kartenruecken
                      data-kartenruecken-thema={current.thema ?? ""}
                    >
                      {current.thema ? (
                        <ActivityKartenruecken thema={current.thema} />
                      ) : (
                        <img src="/assets/activity/card-back.jpg" alt="Activity Kartenrücken" />
                      )}
                    </div>
                  ) : null}
                  <div className="act-hand__kartetext">
                    {current.modus === "klassik" && current.risiko ? (
                      <p className="act-hand__rule" data-act-risiko-anzeige>
                        Risiko {current.risiko} · {current.risiko} Schritte bei Erfolg.
                      </p>
                    ) : null}
                    {current.termPunkte > 1 && current.modus !== "klassik" ? (
                      <p className="act-hand__rule" data-act-doppel>
                        Doppel · {current.termPunkte} Punkte für diesen Begriff.
                      </p>
                    ) : null}
                    <p className="act-hand__rule">
                      {current.category
                        ? ACTIVITY_CATEGORY_HINT[current.category]
                        : "Begriff zeigen und erklären."}
                    </p>
                    {current.modus === "klassik" && current.offeneRunde ? (
                      <p className="act-hand__rule" data-act-offen-hinweis>
                        Offenes Feld: Alle anderen Teams buzzern. TV löst auf.
                      </p>
                    ) : null}
                    {!begriffSichtbar ? (
                      <button
                        type="button"
                        className="act-hand__primary act-hand__showterm"
                        data-act-term-zeigen
                        disabled={pending || !current.term}
                        onClick={() => setBegriffSichtbar(true)}
                      >
                        Begriff zeigen
                      </button>
                    ) : null}
                    {begriffSichtbar && current.term ? (
                      <>
                        <p className="act-hand__term" data-act-term>
                          {current.term.term}
                        </p>
                        {current.term.tabuHints?.length ? (
                          <ul className="act-hand__tabu" data-act-tabu-hints>
                            {current.term.tabuHints.map((hinweis) => (
                              <li key={hinweis}>{hinweis}</li>
                            ))}
                          </ul>
                        ) : null}
                        <button
                          type="button"
                          className="act-hand__secondary act-hand__hide"
                          data-act-term-verbergen
                          onClick={() => setBegriffSichtbar(false)}
                        >
                          Begriff verbergen
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  className="act-hand__secondary act-hand__joker"
                  data-act-joker
                  disabled={pending || !me?.jokerAvailable}
                  onClick={() => void call({ action: "joker" })}
                >
                  {me?.jokerAvailable ? "Joker: Begriff tauschen" : "Joker verbraucht"}
                </button>
                <button
                  type="button"
                  className="act-hand__secondary act-hand__fertig"
                  data-act-fertig
                  disabled={pending}
                  onClick={() => void call({ action: "fertig" })}
                >
                  Fertig
                </button>
                <p className="act-hand__hint act-hand__kartehint">Nur du siehst den Begriff. Der TV zeigt Kategorie und Zeit.</p>
              </section>
            ) : (
              <section
                className="act-hand__block act-hand__turncard"
                data-act-turn-card
                data-act-step="karte"
              >
                {current.offeneRunde && current.offeneRunden ? (
                  <>
                    <p className="act-hand__value" data-act-offen-runde>
                      Offenes Feld! Rate mit und drück den Buzzer.
                    </p>
                    {current.buzzer ? (
                      <p className="act-hand__hint" data-act-buzzer-ergebnis>
                        {current.buzzer.playerId === me.id
                          ? "Du warst zuerst. Der TV löst auf."
                          : `${current.buzzer.playerName} war zuerst.`}
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="act-hand__primary act-hand__buzzer"
                        data-act-buzzer
                        disabled={pending || current.buzzer !== null}
                        onClick={() => void call({ action: "buzzer" })}
                      >
                        Ich weiß es
                      </button>
                    )}
                  </>
                ) : (
                  <p className="act-hand__value" data-act-wurf-wait>
                    Wartet.{" "}
                    {turnPlayer ? `${turnPlayer.name} zeigt einen Begriff.` : "Gleich geht es weiter."}
                  </p>
                )}
                <p className="act-hand__hint">
                  {kartenKategorie ? `Kategorie: ${kartenKategorie} · ` : ""}Noch {" "}
                  <span
                    className="act-hand__termtimer"
                    data-act-term-timer={String(kartenSekunden)}
                  >
                    {kartenSekunden} s
                  </span>
                </p>
                <p className="act-hand__hint">Der Begriff bleibt auf dem Handy der Person am Zug.</p>
              </section>
            )
          ) : current.step === "wertung" ? (
            <section
              className="act-hand__block act-hand__turncard"
              data-act-turn-card
              data-act-step="wertung"
            >
              <p className="act-hand__value" data-act-wertung-wait>
                {me?.isTurn
                  ? "Fertig. Schau auf den Fernseher: Richtig oder Weiter?"
                  : "Wartet. Der TV fragt Richtig?"}
              </p>
              <p className="act-hand__hint">
                {turnPlayer
                  ? `${turnPlayer.name}: ${kartenKategorie ?? zielLabel}. ${
                      current.termPunkte > 1 ? `${current.termPunkte} Punkte bei Richtig.` : "1 Punkt bei Richtig."
                    }`
                  : "Schau auf den Fernseher."}
              </p>
            </section>
          ) : current.step === "ereignis" ? (
            <section
              className="act-hand__block act-hand__turncard"
              data-act-turn-card
              data-act-step="ereignis"
            >
              <p className="act-hand__value" data-act-event-text>
                {current.event?.text ?? "Ereignis."}
              </p>
              <p className="act-hand__hint">
                {me?.isTurn
                  ? "Schau auf den Fernseher. Es geht gleich weiter."
                  : `Wartet. ${turnPlayer?.name ?? "Jemand"} ist dran.`}
              </p>
            </section>
          ) : (
            <section
              className="act-hand__block act-hand__turncard"
              data-act-turn-card
              data-act-step={current.step}
            >
              {me?.isTurn ? (
                <>
                  <p className="act-hand__value" data-act-turn-text>
                    {current.step === "wurf"
                      ? "Würfle jetzt. Der TV zeigt deinen Wurf."
                      : current.step === "laufen"
                        ? `Du hast eine ${current.die ?? "?"} gewürfelt. Deine Figur läuft ${current.die ?? 0} ${current.die === 1 ? "Feld" : "Felder"}.`
                        : `Du landest auf ${zielLabel}.`}
                  </p>
                  {current.step === "wurf" ? (
                    <button
                      type="button"
                      className="act-hand__primary act-hand__roll"
                      data-act-wurf
                      disabled={pending}
                      onClick={() => void call({ action: "wurf" })}
                    >
                      Würfeln
                    </button>
                  ) : (
                    <p className="act-hand__hint">Schau auf den Fernseher.</p>
                  )}
                </>
              ) : (
                <>
                  <p className="act-hand__value" data-act-wurf-wait>
                    Wartet.{" "}
                    {turnPlayer ? `${turnPlayer.name} ist dran.` : "Gleich ist die nächste Person dran."}
                  </p>
                  <p className="act-hand__hint">
                    {turnPlayer && current.step === "wurf"
                      ? `${turnPlayer.name} würfelt am Handy.`
                      : turnPlayer
                        ? `${turnPlayer.name} würfelt und läuft.`
                        : "Der Würfelknopf kommt, sobald du dran bist."}
                  </p>
                </>
              )}
            </section>
          )}
          <p className="act-hand__progress" data-act-turn>
            Zug {current.turnIndex + 1}
          </p>
        </>
      ) : null}

      {current.phase === "spiel" && !current.step ? (
        <>
          {me?.isPresenter && current.term ? (
            <section className="act-hand__termcard" aria-live="polite">
              <p className="act-hand__category">
                {ACTIVITY_CATEGORY_LABEL[current.term.category]}
              </p>
              <p className="act-hand__term" data-act-term>
                {current.term.term}
              </p>
              <p className="act-hand__rule">{ACTIVITY_CATEGORY_HINT[current.term.category]}</p>
              <p className="act-hand__turnpoints">
                {currentTeam?.name ?? "Team"} · {punktText(current.currentTurn?.points ?? 0)} in
                diesem Zug
              </p>
              <div className="act-hand__answers">
                <button
                  type="button"
                  className="act-hand__primary act-hand__answer"
                  disabled={pending}
                  onClick={() =>
                    void call({ action: "answer", outcome: "richtig", termId: current.term?.id })
                  }
                >
                  Richtig <span className="act-hand__plus">+1</span>
                </button>
                <button
                  type="button"
                  className="act-hand__secondary act-hand__answer"
                  disabled={pending}
                  onClick={() =>
                    void call({ action: "answer", outcome: "weiter", termId: current.term?.id })
                  }
                >
                  Weiter
                </button>
              </div>
              <p className="act-hand__hint">Weiter bringt den nächsten Begriff, ohne Punkt.</p>
            </section>
          ) : inCurrentTeam ? (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {current.presenter
                  ? `${current.presenter.name} zeigt gerade. Der Begriff bleibt auf dem Handy von ${current.presenter.name}.`
                  : "Der Begriff wird geholt …"}
              </p>
              {current.presenter && current.presenter.id !== meId ? (
                <button
                  type="button"
                  className="act-hand__secondary"
                  disabled={pending}
                  onClick={() => void call({ action: "claim", force: true })}
                >
                  Ich übernehme
                </button>
              ) : null}
            </section>
          ) : (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {currentTeam ? `${currentTeam.name} spielt gerade.` : "Ein anderes Team spielt."}{" "}
                Der Begriff steht nur auf dem Handy der darstellenden Person.
              </p>
              {current.category ? (
                <p className="act-hand__categoryline">
                  Kategorie: <strong>{ACTIVITY_CATEGORY_LABEL[current.category]}</strong>
                </p>
              ) : null}
              <p className="act-hand__scoreline">
                Dein Team: <strong>{myTeam?.name ?? "kein Team"}</strong> ·{" "}
                {punktText(myTeam?.score ?? 0)}
              </p>
            </section>
          )}
          <p className="act-hand__progress" data-act-turn>
            Zug {current.turnIndex + 1}
          </p>
        </>
      ) : null}

      {current.phase === "zug_ende" ? (
        <section className="act-hand__block" aria-live="polite">
          <p className="act-hand__value">
            {current.lastTurn
              ? `${current.lastTurn.teamName}: ${punktText(current.lastTurn.points)} in diesem Zug.`
              : "Der Zug ist vorbei."}
          </p>
          <ul className="act-hand__scores">
            {current.teams.map((team) => (
              <li key={team.id} className={team.id === current.lastTurn?.teamId ? "is-last" : undefined}>
                <span>{team.name}</span>
                <strong>{team.score}</strong>
              </li>
            ))}
          </ul>
          {nextTeam ? (
            <p className="act-hand__next">
              Gleich dran: <strong>{nextTeam.name}</strong>
              {breakSeconds !== null ? ` · in ${breakSeconds} s` : ""}
            </p>
          ) : null}
        </section>
      ) : null}

      {current.phase === "ergebnis" ? (
        <section className="act-hand__block" aria-live="polite" data-act-hand-ergebnis>
          <p className="act-hand__winner" data-act-hand-winner>
            {current.winnerPlayerId
              ? `${current.players.find((player) => player.id === current.winnerPlayerId)?.name ?? "Jemand"} gewinnt`
              : current.winnerTeamIds.length === 1
                ? `${current.teams.find((team) => team.id === current.winnerTeamIds[0])?.name ?? "Team"} gewinnt`
                : "Partie beendet"}
          </p>
          {current.players.length > 0 ? (
            <ul className="act-hand__scores" data-act-hand-punkte>
              {[...current.players]
                .sort((a, b) => (b.punkte ?? 0) - (a.punkte ?? 0))
                .map((player) => {
                  const punkte = player.punkte ?? 0;
                  return (
                    <li
                      key={player.id}
                      className={player.id === current.winnerPlayerId ? "is-winner" : undefined}
                      data-act-hand-player={player.name}
                      data-act-hand-points={String(punkte)}
                    >
                      <span>{player.name}</span>
                      <strong>{punkte === 1 ? "1 Punkt" : `${punkte} Punkte`}</strong>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <ul className="act-hand__scores">
              {[...current.teams]
                .sort((a, b) => b.score - a.score)
                .map((team) => (
                  <li
                    key={team.id}
                    className={current.winnerTeamIds.includes(team.id) ? "is-winner" : undefined}
                  >
                    <span>{team.name}</span>
                    <strong>{team.score}</strong>
                  </li>
                ))}
            </ul>
          )}
          <p className="act-hand__hint">
            Nochmal, Zur Lobby oder Lobby schließen entscheidet der Fernseher.
          </p>
        </section>
      ) : null}

      {error ? (
        <p className="act-hand__error" role="alert">
          {error}
        </p>
      ) : null}

      <details className="act-hand__options act-hand__teamswitch" data-act-team-switch>
        <summary className="act-hand__options-summary">Team</summary>
        <div className="act-hand__options-body">
          <p className="act-hand__hint" data-act-team-label>
            {me ? `${me.name}${myTeam ? ` · ${myTeam.name}` : " · noch kein Team"}` : "Dabei"}
          </p>
          <div className="act-hand__teamlist" role="group" aria-label="Team wählen">
            {current.teams.map((team) => {
              const mine = me?.teamId === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  className="act-hand__teamoption"
                  data-act-team-option={team.id}
                  aria-pressed={mine}
                  disabled={pending || current.phase !== "lobby"}
                  onClick={() => void call({ action: "team", teamId: team.id })}
                >
                  <span
                    className="act-hand__teamswatch"
                    style={{ background: ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                    aria-hidden="true"
                  />
                  <span className="act-hand__teamoptionname">{team.name}</span>
                  <span className="act-hand__teamoptionmark" aria-hidden="true">
                    {mine ? "Gewählt" : ""}
                  </span>
                </button>
              );
            })}
          </div>
          {current.phase !== "lobby" ? (
            <p className="act-hand__hint">Teamwechsel geht nur in der Lobby.</p>
          ) : null}
          <p className="act-hand__hint act-hand__version" data-app-version>
            {APP_VERSION_LABEL}
          </p>
        </div>
      </details>
    </main>
  );
}
