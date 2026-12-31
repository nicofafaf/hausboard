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
import { ACTIVITY_SPIELZEITEN, activityLaengeForSpielzeit } from "@/lib/activity/brett";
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
import { ACTIVITY_REGELN } from "@/lib/activity/regeln";
import { ACTIVITY_FELD_LABEL, activityFeldTyp } from "@/lib/activity/brett";
import { APP_VERSION_LABEL } from "@/lib/version";
import { vibriere } from "@/lib/game/haptik";
import { getActivityFingerprint, readActivityFigur, writeActivityFigur } from "@/lib/connect/device";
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
  adminRolle = false,
}: {
  code: string;
  initial: PublicActivityState;
  meId: string;
  /** Bestehende Admin-Rolle am Handy: darf die Steuerleiste auch ohne erstes Handy bedienen. */
  adminRolle?: boolean;
}) {
  const { room, setRoom } = useActivityRoom(code, "play", initial);
  const current = room ?? initial;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const claimedTurn = useRef<string | null>(null);
  const serverNow = useServerClock(current.now) ?? current.now;
  const [figurWahl, setFigurWahl] = useState<ActivityFigurKey>(() => {
    if (current.me?.bereit && current.me.figur) return current.me.figur;
    const gemerkt = readActivityFigur();
    if ((ACTIVITY_FIGUR_KEYS as readonly string[]).includes(gemerkt)) return gemerkt as ActivityFigurKey;
    return current.me?.figur ?? ACTIVITY_FIGUR_KEYS[0]!;
  });
  const [farbeWahl, setFarbeWahl] = useState<ActivityFarbe>(
    () => current.me?.farbe ?? "messing",
  );
  const [gastName, setGastName] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [begriffSichtbar, setBegriffSichtbar] = useState(false);
  const [gegnerSichtbar, setGegnerSichtbar] = useState(false);
  const rulesRef = useRef<HTMLDetailsElement>(null);
  // Fingerabdruck dieses Handys: ein Neuladen bleibt dieselbe Person, ein
  // zweiter Tab mit demselben Handy erzeugt keine zweite Spielfigur.
  useEffect(() => {
    getActivityFingerprint();
  }, []);
  const gegnerTermId = current.gegnerTerm?.id ?? null;
  useEffect(() => {
    setGegnerSichtbar(false);
  }, [gegnerTermId]);
  const termRef = useRef<HTMLParagraphElement | null>(null);
  type TermFit = { id: string; size: number; lines: string[] | null; squeeze: number };
  const [termFit, setTermFit] = useState<TermFit | null>(null);
  const termId = current.term?.id ?? null;

  // Begriff so groß wie möglich, aber höchstens zwei Zeilen und nie abgeschnitten.
  // Passt ein langer Begriff bei 88 px nicht in zwei Zeilen, wird er an der
  // Wortgrenze geteilt und die Zeilen werden ruhig auf die Breite gedrückt.
  useEffect(() => {
    const el = termRef.current;
    const term = current.term?.term ?? null;
    if (!el || !term || !termId || current.step) return;
    const fit = () => {
      let size = 168;
      el.style.fontSize = `${size}px`;
      while (size > 88) {
        const line = parseFloat(getComputedStyle(el).lineHeight) || size * 1.02;
        if (el.scrollHeight <= line * 2 + 2 && el.scrollWidth <= el.clientWidth + 1) break;
        size -= 4;
        el.style.fontSize = `${size}px`;
      }
      const line = parseFloat(getComputedStyle(el).lineHeight) || size * 1.02;
      if (el.scrollHeight <= line * 2 + 2 && el.scrollWidth <= el.clientWidth + 1) {
        setTermFit({ id: termId, size, lines: null, squeeze: 1 });
        return;
      }
      const words = term.split(/\s+/);
      let links = term;
      let rechts = "";
      if (words.length >= 2) {
        let best = 1;
        let bestDiff = Infinity;
        for (let i = 1; i < words.length; i += 1) {
          const l = words.slice(0, i).join(" ");
          const r = words.slice(i).join(" ");
          const diff = Math.abs(l.length - r.length);
          if (diff < bestDiff) {
            bestDiff = diff;
            best = i;
          }
        }
        links = words.slice(0, best).join(" ");
        rechts = words.slice(best).join(" ");
      } else if (term.length > 1) {
        const mitte = Math.ceil(term.length / 2);
        links = term.slice(0, mitte);
        rechts = term.slice(mitte);
      }
      let squeeze = 1;
      try {
        const cs = getComputedStyle(el);
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.font = `${cs.fontWeight} 88px ${cs.fontFamily}`;
          const breit = Math.max(ctx.measureText(links).width, rechts ? ctx.measureText(rechts).width : 0);
          squeeze = Math.max(0.3, Math.min(1, (el.clientWidth - 6) / Math.max(1, breit)));
        }
      } catch {
        squeeze = 0.8;
      }
      setTermFit({ id: termId, size: 88, lines: rechts ? [links, rechts] : [links], squeeze });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [termId, current.step]);

  // Jede neue Karte beginnt verdeckt: Fremde sollen nicht mitlesen.
  useEffect(() => {
    setBegriffSichtbar(false);
  }, [current.step, current.turnPlayerId, current.term?.id]);

  // Tab-Wechsel, App-Wechsel oder Fokusverlust verbergen den Begriff sofort.
  useEffect(() => {
    const verbergen = () => setBegriffSichtbar(false);
    const onSicht = () => {
      if (document.visibilityState === "hidden") verbergen();
    };
    document.addEventListener("visibilitychange", onSicht);
    window.addEventListener("blur", verbergen);
    window.addEventListener("pagehide", verbergen);
    return () => {
      document.removeEventListener("visibilitychange", onSicht);
      window.removeEventListener("blur", verbergen);
      window.removeEventListener("pagehide", verbergen);
    };
  }, []);

  // Der Server bleibt maßgeblich: wechselt dort Figur oder Farbe, zieht die
  // Auswahl am Handy ruhig nach. Eine nur lokal gemerkte Figur bleibt stehen,
  // bis die Person in der Lobby „Fertig“ tippt.
  useEffect(() => {
    if (!current.me) return;
    if (!current.me.bereit && current.phase === "lobby") return;
    setFigurWahl(current.me.figur);
    setFarbeWahl(current.me.farbe);
  }, [current.me?.figur, current.me?.farbe, current.me?.bereit, current.phase]);

  const adminCall = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      setAdminBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/activity/${code}/admin`, {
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
        setAdminBusy(false);
      }
    },
    [code, setRoom],
  );

  const call = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      setPending(true);
      setError(null);
      // Kein Knopf bleibt hängen: eine Anfrage bricht nach 8 s ab und gibt die
      // Auswahl wieder frei, auch wenn das Netz auf dem Handy stockt.
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(`/api/activity/${code}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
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
      } catch (error) {
        setError(
          error instanceof DOMException && error.name === "AbortError"
            ? "Das dauert zu lange – versuch es noch einmal."
            : "Verbindung weg – versuch es noch einmal.",
        );
        return false;
      } finally {
        window.clearTimeout(timer);
        setPending(false);
      }
    },
    [code, setRoom],
  );

  // Haptik bei 10 s, 5 s und 0 s für die darstellende Person am Handy.
  const haptikRef = useRef<string>("");
  useEffect(() => {
    if (current.phase !== "spiel") return;
    if (current.step !== "karte" && current.step !== null) return;
    if (!current.me?.isPresenter) return;
    if (current.endsAt === null) return;
    const rest = Math.max(0, Math.ceil((current.endsAt - serverNow) / 1000));
    if (rest !== 10 && rest !== 5 && rest !== 0) return;
    const key = `${current.term?.id ?? ""}:${rest}:${current.turnPlayerId ?? ""}`;
    if (haptikRef.current === key) return;
    haptikRef.current = key;
    vibriere(rest === 10 ? "timer10" : rest === 5 ? "timer5" : "timer0");
  }, [
    current.phase,
    current.step,
    current.me?.isPresenter,
    current.endsAt,
    current.term?.id,
    current.turnPlayerId,
    serverNow,
  ]);

  // Haptik für offene Jury: einmal pro Begriff für stimmberechtigte Handys.
  const juryHaptikRef = useRef<string>("");
  useEffect(() => {
    if (current.jury && current.jury.canVote) {
      if (juryHaptikRef.current !== current.jury.termId) {
        juryHaptikRef.current = current.jury.termId;
        vibriere("jury");
      }
    } else if (!current.jury) {
      juryHaptikRef.current = "";
    }
  }, [current.jury?.termId, current.jury?.canVote, current.jury]);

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
    if (me?.lateJoin) return;
    if (claimedTurn.current === turnKey) return;
    claimedTurn.current = turnKey;
    void call({ action: "claim" });
  }, [call, current.phase, current.presenter, current.term, inCurrentTeam, me?.lateJoin, pending, turnKey]);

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
    (current.step === "laufen" || current.step === "feld" || current.step === "karte")
      ? current.move.to
      : (me?.feld ?? 0);
  const zielLabel = current.feldart
    ? ACTIVITY_FELD_LABEL[current.feldart]
    : ACTIVITY_FELD_LABEL[activityFeldTyp(zielFeld)];
  const kartenRestMs =
    current.step === "karte" && current.buzzer && current.buzzerRestMs !== null
      ? current.buzzerRestMs
      : current.endsAt !== null
        ? Math.max(0, current.endsAt - serverNow)
        : 0;
  const kartenSekunden =
    current.step === "karte" ? Math.max(0, Math.ceil(kartenRestMs / 1000)) : 0;
  const kartenKategorie = current.category ? ACTIVITY_CATEGORY_LABEL[current.category] : null;
  const kartenMs = Math.max(1, current.turnMs || 60_000);
  const timerAnteil = Math.max(0, Math.min(100, Math.round((kartenRestMs / kartenMs) * 100)));
  const meinTeamGesperrt =
    current.step === "karte" &&
    !!me?.teamId &&
    (current.buzzerGesperrt ?? []).includes(me.teamId);
  const fallbackTeams =
    current.step === "karte" && current.offeneRunde && me?.kannBuzzerFallback
      ? current.teams.filter(
          (team) =>
            !(current.buzzerGesperrt ?? []).includes(team.id) &&
            !current.players.some(
              (player) => player.teamId === team.id && player.online && !player.ohneHandy,
            ),
        )
      : [];

  const title =
    current.phase === "lobby"
      ? lobbySeconds !== null
        ? "Gleich geht's los"
        : me?.bereit
          ? "Bereit"
          : "Figur wählen"
      : current.phase === "spiel"
        ? current.step
          ? current.step === "offen" || (current.offeneRunde && current.step === "karte" && !me?.isTurn)
            ? "Offene Runde"
            : me?.isTurn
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
                      : current.step === "aufloesung"
                        ? "Auflösung"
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
    <main
      className={current.phase === "lobby" ? "act-hand act-hand--lobby" : "act-hand"}
      data-act-phase={current.phase}
    >
      <header className="act-hand__head">
        <div>
          <p className="act-hand__eyebrow">Activity</p>
          <p className="act-hand__who">
            {me ? `${me.name}${myTeam ? ` · ${myTeam.name}` : " · noch kein Team"}` : "Dabei"}
          </p>
        </div>
      </header>

      {current.testmodus ? (
        <p className="act-hand__test" data-act-test-badge>
          Testrunde · Gegenrolle automatisch
        </p>
      ) : null}

      <h1 className="act-hand__title">{title}</h1>

      {current.phase === "lobby" ? (
        <p className="act-hand__vorschau" data-act-hand-vorschau>
          {current.vorschau.text}
        </p>
      ) : null}

      {current.phase === "spiel" && me?.lateJoin ? (
        <section className="act-hand__latejoin" data-act-late-join aria-live="polite">
          <p className="act-hand__latejointext" data-act-late-join-text>
            Du bist dabei, {myTeam?.name ?? "Team"}. Du zeichnest/errätst in der nächsten Runde.
          </p>
          <div className="act-hand__latejoinrow" role="group" aria-label="Figur und Farbe ändern">
            <button
              type="button"
              className="act-hand__latebtn"
              data-act-late-figur
              disabled={pending}
              onClick={() => {
                const currentFigur = me.figur;
                const start = ACTIVITY_FIGUREN.findIndex((entry) => entry.key === currentFigur);
                const belegt = new Set(current.players.map((player) => player.figur));
                let next = currentFigur;
                for (let step = 1; step <= ACTIVITY_FIGUREN.length; step += 1) {
                  const kandidat = ACTIVITY_FIGUREN[(start + step + ACTIVITY_FIGUREN.length) % ACTIVITY_FIGUREN.length]!;
                  if (!belegt.has(kandidat.key) || kandidat.key === currentFigur) {
                    next = kandidat.key;
                    break;
                  }
                }
                setFigurWahl(next);
                writeActivityFigur(next);
                void call({ action: "figur", figur: next, farbe: me.farbe });
              }}
            >
              Figur: {activityFigurInfo(me.figur).label}
            </button>
            <button
              type="button"
              className="act-hand__latebtn"
              data-act-late-farbe
              disabled={pending}
              onClick={() => {
                const currentFarbe = me.farbe;
                const start = ACTIVITY_FARBEN.findIndex((entry) => entry.key === currentFarbe);
                const belegt = new Set(current.players.map((player) => player.farbe));
                let next = currentFarbe;
                for (let step = 1; step <= ACTIVITY_FARBEN.length; step += 1) {
                  const kandidat = ACTIVITY_FARBEN[(start + step + ACTIVITY_FARBEN.length) % ACTIVITY_FARBEN.length]!;
                  if (!belegt.has(kandidat.key) || kandidat.key === currentFarbe) {
                    next = kandidat.key;
                    break;
                  }
                }
                setFarbeWahl(next);
                void call({ action: "figur", figur: me.figur, farbe: next });
              }}
            >
              Farbe: {activityFarbeInfo(me.farbe).label}
            </button>
          </div>
        </section>
      ) : null}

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
              {me.bereit ? "Bereit" : ""}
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
            onClick={() => {
              writeActivityFigur(figurWahl);
              void call({ action: "figur", figur: figurWahl, farbe: farbeWahl });
            }}
          >
            Fertig
          </button>
        </section>
      ) : null}

      {current.phase === "spiel" && current.step ? (
        <>
          {current.step === "risiko" ? (
            me?.isTurn ? (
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
                  Wartet. {turnPlayer?.name ?? "Der Darsteller"} wählt 3, 4 oder 5 Punkte.
                </p>
              </section>
            )
          ) : current.step === "offen" ? (
            <section
              className="act-hand__block act-hand__turncard act-hand__offenintro"
              data-act-turn-card
              data-act-step="offen"
            >
              <p className="act-hand__offentitel" data-act-hand-offen>
                OFFENE RUNDE
              </p>
              <p className="act-hand__offenpunkte">6 PUNKTE · ALLE RATEN MIT</p>
              <p className="act-hand__hint">
                {me?.isTurn
                  ? "Mach dich bereit. Gleich erscheint dein Begriff."
                  : "Gleich buzzert ihr alle um die Wette."}
              </p>
            </section>
          ) : current.step === "karte" ? (
            me?.isTurn ? (
              <section
                className="act-hand__block act-hand__termcard act-hand__karte"
                data-act-turn-card
                data-act-step="karte"
                data-act-karte
                aria-live="polite"
              >
                <div className="act-hand__kartehead" data-act-karte-top>
                  <p className="act-hand__karteart" data-act-term-category>
                    {current.offeneRunde ? "OFFENE RUNDE" : kartenKategorie ?? "Karte"}
                  </p>
                  <p className="act-hand__kartepunkte" data-act-karte-punkte>
                    {current.termPunkte} {current.termPunkte === 1 ? "Punkt" : "Punkte"}
                  </p>
                </div>
                {current.offeneRunde ? (
                  <p className="act-hand__offenzeile" data-act-offen-hinweis>
                    6 PUNKTE · ALLE RATEN MIT
                  </p>
                ) : null}
                <div
                  className={
                    begriffSichtbar
                      ? "act-hand__kartebody act-hand__kartebody--offen"
                      : "act-hand__kartebody"
                  }
                  data-act-karte-mitte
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
                    {!begriffSichtbar ? (
                      <button
                        type="button"
                        className="act-hand__primary act-hand__showterm"
                        data-act-term-zeigen
                        disabled={pending || !current.term}
                        onClick={() => {
                          setBegriffSichtbar(true);
                          vibriere("aktion");
                        }}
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
                            {current.term.tabuHints.slice(0, 3).map((hinweis) => (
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
                <div className="act-hand__kartefuss" data-act-karte-unten>
                  <div className="act-hand__timebar" aria-hidden="true">
                    <span style={{ width: `${timerAnteil}%` }} data-act-timebar />
                  </div>
                  {current.offeneRunde ? (
                    current.buzzer ? (
                      <>
                        <p className="act-hand__buzzerinfo" data-act-buzzer-ergebnis>
                          {current.buzzer.playerId === me.id
                            ? "Du warst zuerst. Richtig oder Falsch?"
                            : `${current.buzzer.playerName} · ${current.buzzer.teamName ?? "Team"} war zuerst. Richtig oder Falsch?`}
                        </p>
                        <div className="act-hand__answers act-hand__buzzerwertung">
                          <button
                            type="button"
                            className="act-hand__primary act-hand__answer"
                            data-act-buzzer-richtig
                            disabled={pending}
                            onClick={() => {
                              vibriere("aktion");
                              void call({ action: "buzzerWertung", outcome: "richtig" });
                            }}
                          >
                            Richtig
                          </button>
                          <button
                            type="button"
                            className="act-hand__secondary act-hand__answer"
                            data-act-buzzer-falsch
                            disabled={pending}
                            onClick={() => void call({ action: "buzzerWertung", outcome: "falsch" })}
                          >
                            Falsch
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="act-hand__hint" data-act-offen-warten>
                        Alle anderen Teams buzzern. Du zeigst den Begriff.
                      </p>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        className="act-hand__primary act-hand__erraten"
                        data-act-erraten
                        disabled={pending || !current.term}
                        onClick={() => {
                          vibriere("aktion");
                          void call({ action: "erraten", termId: current.term?.id });
                        }}
                      >
                        Erraten
                      </button>
                      <div className="act-hand__kartenextra">
                        <button
                          type="button"
                          className="act-hand__secondary act-hand__joker"
                          data-act-joker
                          disabled={pending || !me?.jokerAvailable}
                          onClick={() => void call({ action: "joker" })}
                        >
                          {me?.jokerAvailable ? "Joker" : "Joker verbraucht"}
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
                      </div>
                    </>
                  )}
                </div>
              </section>
            ) : (
              <section
                className="act-hand__block act-hand__turncard act-hand__kartewarten"
                data-act-turn-card
                data-act-step="karte"
                data-act-karte-anderes
              >
                {current.offeneRunde ? (
                  <>
                    <p className="act-hand__offenzeile" data-act-offen-hinweis>
                      OFFENE RUNDE · 6 PUNKTE · ALLE RATEN MIT
                    </p>
                    {meinTeamGesperrt ? (
                      <p className="act-hand__buzzerstatus" data-act-buzzer-gesperrt>
                        Team gesperrt · Diese Karte ist vorbei für euch.
                      </p>
                    ) : current.buzzer ? (
                      <p className="act-hand__buzzerstatus" data-act-buzzer-ergebnis>
                        {current.buzzer.playerId === me.id
                          ? "Du warst zuerst. Der TV entscheidet."
                          : `${current.buzzer.playerName} · ${current.buzzer.teamName ?? "Team"} war zuerst.`}
                      </p>
                    ) : me?.darfBuzzern ? (
                      <button
                        type="button"
                        className="act-hand__primary act-hand__buzzer act-hand__buzzer--gross"
                        data-act-buzzer
                        disabled={pending}
                        onClick={() => {
                          void call({ action: "buzzer" }).then((ok) => {
                            if (ok) vibriere("buzzer");
                          });
                        }}
                      >
                        BUZZER
                      </button>
                    ) : (
                      <p className="act-hand__buzzerstatus" data-act-buzzer-warten>
                        Gleich buzzert ihr. Alle außer dem Darsteller sind dran.
                      </p>
                    )}
                    {fallbackTeams.length > 0 && !current.buzzer ? (
                      <div className="act-hand__fallback" data-act-buzzer-fallback>
                        {fallbackTeams.map((team) => (
                          <button
                            key={team.id}
                            type="button"
                            className="act-hand__secondary"
                            data-act-buzzer-team={team.id}
                            disabled={pending}
                            onClick={() => {
                              void call({ action: "buzzer", teamId: team.id }).then((ok) => {
                                if (ok) vibriere("buzzer");
                              });
                            }}
                          >
                            Für {team.name} buzzern
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    <p className="act-hand__value" data-act-rollenhinweis>
                      {me?.inCurrentTeam
                        ? `Dein Team rät · ${turnPlayer?.name ?? "Darsteller"} · ${kartenKategorie ?? "Karte"}`
                        : "Gegner dran · Auf Regeln achten"}
                    </p>
                    <p className="act-hand__hint">
                      {me?.inCurrentTeam
                        ? "Hör zu und rate mit."
                        : `${turnPlayer?.name ?? "Der Darsteller"} zeigt einen Begriff · ${kartenKategorie ?? "Karte"}`}
                    </p>
                    {current.gegnerTerm && !me?.inCurrentTeam ? (
                      <div className="act-hand__gegner" data-act-gegner-term>
                        {gegnerSichtbar ? (
                          <>
                            <p className="act-hand__gegnerwort" data-act-gegner-wort>
                              {current.gegnerTerm.term}
                            </p>
                            <button
                              type="button"
                              className="act-hand__secondary act-hand__gegnerbtn"
                              data-act-gegner-toggle
                              aria-pressed="true"
                              onClick={() => setGegnerSichtbar(false)}
                            >
                              Begriff ausblenden
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="act-hand__secondary act-hand__gegnerbtn"
                            data-act-gegner-toggle
                            aria-pressed="false"
                            onClick={() => setGegnerSichtbar(true)}
                          >
                            Begriff zeigen
                          </button>
                        )}
                      </div>
                    ) : null}
                  </>
                )}
                <div className="act-hand__timebar" aria-hidden="true">
                  <span style={{ width: `${timerAnteil}%` }} data-act-timebar />
                </div>
                <p className="act-hand__hint">
                  Noch{" "}
                  <span
                    className="act-hand__termtimer"
                    data-act-term-timer={String(kartenSekunden)}
                  >
                    {kartenSekunden} s
                  </span>
                  {current.offeneRunde && current.buzzer ? " · Uhr steht" : ""}
                </p>
              </section>
            )
          ) : current.step === "aufloesung" ? (
            <section
              className={`act-hand__block act-hand__turncard act-hand__aufloesung${
                current.brettAufloesung?.art === "ok" ? " act-hand__aufloesung--ok" : ""
              }`}
              data-act-turn-card
              data-act-step="aufloesung"
              data-act-aufloesung={current.brettAufloesung?.art ?? ""}
              data-act-aufloesung-outcome={current.brettAufloesung?.outcome ?? ""}
            >
              <p className="act-hand__value" data-act-aufloesung-text>
                {current.brettAufloesung?.art === "ok"
                  ? `Richtig · +${current.brettAufloesung.punkte} ${
                      current.brettAufloesung.punkte === 1 ? "Punkt" : "Punkte"
                    }`
                  : current.brettAufloesung?.outcome === "zeit"
                    ? "Zeit vorbei · 0 Punkte"
                    : current.brettAufloesung?.outcome === "fertig"
                      ? "Fertig · 0 Punkte"
                      : current.brettAufloesung?.outcome === "falsch"
                        ? "Falsch · 0 Punkte"
                        : "Verstoß · 0 Punkte"}
              </p>
              {current.term ? (
                <p className="act-hand__aufloesungsterm" data-act-aufloesung-term>
                  {current.term.term}
                </p>
              ) : null}
              <p className="act-hand__hint">
                {current.category ? ACTIVITY_CATEGORY_LABEL[current.category] : ""}
                {" · "}
                Schau auf den Fernseher.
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
            <section
              className="act-hand__termcard act-hand__termcard--voll"
              aria-live="polite"
              data-act-card
            >
              {current.testmodus ? (
                <p className="act-hand__cardtest" data-act-test-badge>
                  Testrunde · Gegenrolle automatisch
                </p>
              ) : null}
              <p className="act-hand__cardkategorie" data-act-term-category>
                {ACTIVITY_CATEGORY_LABEL[current.term.category]}
              </p>
              <p
                ref={termRef}
                className={
                  termFit?.id === termId && termFit.lines
                    ? "act-hand__term act-hand__term--voll act-hand__term--zeilen"
                    : "act-hand__term act-hand__term--voll"
                }
                data-act-term
                style={{
                  fontSize: `${termFit?.id === termId ? termFit.size : 120}px`,
                }}
              >
                {termFit?.id === termId && termFit.lines ? (
                  termFit.lines.map((zeile, index) => (
                    <span
                      key={index}
                      className="act-hand__termline"
                      style={{ transform: `scaleX(${termFit.squeeze})` }}
                    >
                      {zeile}
                    </span>
                  ))
                ) : (
                  current.term.term
                )}
              </p>
              <p className="act-hand__cardzeit" data-act-card-timer aria-live="off">
                {current.endsAt !== null
                  ? Math.max(0, Math.ceil((current.endsAt - serverNow) / 1000))
                  : ""}
              </p>
              {current.jury ? (
                <p className="act-hand__cardjury" data-act-card-jury>
                  Jury prüft. Schau auf den Fernseher.
                </p>
              ) : (
                <div className="act-hand__cardbuttons">
                  <button
                    type="button"
                    className="act-hand__primary act-hand__answer act-hand__answer--gross"
                    data-act-answer-richtig
                    data-act-erraten
                    disabled={pending}
                    onClick={() => {
                      vibriere("aktion");
                      void call({ action: "erraten", termId: current.term?.id });
                    }}
                  >
                    Erraten
                  </button>
                  <button
                    type="button"
                    className="act-hand__secondary act-hand__answer act-hand__answer--gross"
                    data-act-answer-weiter
                    disabled={pending}
                    onClick={() =>
                      void call({ action: "answer", outcome: "weiter", termId: current.term?.id })
                    }
                  >
                    Nächste Karte
                  </button>
                </div>
              )}
            </section>
          ) : inCurrentTeam ? (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {current.presenter
                  ? `${current.presenter.name} zeigt.`
                  : currentTeam?.name ?? ""}
              </p>
            </section>
          ) : (
            <section className="act-hand__block">
              <p className="act-hand__value">
                {currentTeam ? `${currentTeam.name} ist dran.` : ""}
              </p>
              {current.category ? (
                <p className="act-hand__categoryline">
                  {ACTIVITY_CATEGORY_LABEL[current.category]}
                </p>
              ) : null}
              <p className="act-hand__scoreline">
                {myTeam?.name ?? ""} · {punktText(myTeam?.score ?? 0)}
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
          {current.aufloesung ? (
            <div className="act-hand__aufloesung" data-act-hand-aufloesung>
              <p className="act-hand__aufloesung-wort" data-act-hand-aufloesung-wort>
                „{current.aufloesung.term}“
              </p>
              <p className="act-hand__aufloesung-text" data-act-hand-aufloesung-text>
                {current.aufloesung.text}
              </p>
            </div>
          ) : null}
          {nextTeam ? (
            <p className="act-hand__next">
              Gleich dran: <strong>{nextTeam.name}</strong>
              {breakSeconds !== null ? ` · in ${breakSeconds} s` : ""}
            </p>
          ) : null}
          {current.testmodus ? (
            <button
              type="button"
              className="act-hand__primary act-hand__answer act-hand__answer--gross act-hand__testnext"
              data-act-test-weiter-phone
              disabled={pending}
              onClick={() => void call({ action: "testWeiter" })}
            >
              Weiter
            </button>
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
          {current.schlusszug ? (
            <p className="act-hand__schlusszug" data-act-hand-schlusszug>
              {current.schlusszug.text}
            </p>
          ) : null}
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
          {current.testmodus ? (
            <button
              type="button"
              className="act-hand__primary act-hand__answer act-hand__answer--gross act-hand__testnext"
              data-act-test-lobby-phone
              disabled={pending}
              onClick={() => void call({ action: "testLobby" })}
            >
              Zurück zur Lobby
            </button>
          ) : null}
        </section>
      ) : null}

      {error ? (
        <p className="act-hand__error" role="alert">
          {error}
        </p>
      ) : null}

      {current.phase === "lobby" && adminRolle ? (
        <section className="act-hand__admin" data-act-admin-bar aria-label="Lobby leiten">
          <p className="act-hand__adminkopf">Leitung · Admin</p>
          <div className="act-hand__adminrow" role="group" aria-label="Spielzeit">
            {ACTIVITY_SPIELZEITEN.map((min) => {
              const aktiv = (current.spielzeitMin ?? 40) === min;
              return (
                <button
                  key={min}
                  type="button"
                  className={aktiv ? "act-hand__adminbtn is-aktiv" : "act-hand__adminbtn"}
                  data-act-admin-spielzeit={min}
                  aria-pressed={aktiv}
                  disabled={adminBusy}
                  onClick={() => {
                    if (!aktiv) void adminCall({ action: "spielzeit", spielzeit: min });
                  }}
                >
                  {min} min
                </button>
              );
            })}
            <span className="act-hand__adminfelder" data-act-admin-felder={activityLaengeForSpielzeit(current.spielzeitMin ?? 40)}>
              {activityLaengeForSpielzeit(current.spielzeitMin ?? 40)} Felder
            </span>
          </div>
          <div className="act-hand__adminrow" role="group" aria-label="Team-Anzahl">
            {[2, 3, 4].map((count) => {
              const aktiv = current.teams.length === count;
              return (
                <button
                  key={count}
                  type="button"
                  className={aktiv ? "act-hand__adminbtn is-aktiv" : "act-hand__adminbtn"}
                  data-act-admin-team-count={count}
                  aria-pressed={aktiv}
                  disabled={adminBusy}
                  onClick={() => {
                    if (!aktiv) void adminCall({ action: "teamCount", count });
                  }}
                >
                  {count} Teams
                </button>
              );
            })}
          </div>
          <div className="act-hand__adminrow">
            <button
              type="button"
              className="act-hand__adminbtn act-hand__adminbtn--gold"
              data-act-admin-zufall
              disabled={adminBusy || current.players.length < 2}
              onClick={() => void adminCall({ action: "teamZufall" })}
            >
              Zufällig mischen
            </button>
            <button
              type="button"
              className="act-hand__adminbtn act-hand__adminbtn--gold"
              data-act-admin-start
              disabled={adminBusy || !current.canStart}
              onClick={() => void adminCall({ action: "start" })}
            >
              Partie starten
            </button>
          </div>
          <form
            className="act-hand__adminrow"
            onSubmit={(event) => {
              event.preventDefault();
              const name = gastName.trim();
              if (!name || adminBusy) return;
              void adminCall({ action: "addGuest", name }).then((ok) => {
                if (ok) setGastName("");
              });
            }}
          >
            <input
              className="act-hand__admininput"
              type="text"
              maxLength={20}
              placeholder="Gast ohne Handy"
              aria-label="Name für Gast ohne Handy"
              data-act-admin-gast-name
              value={gastName}
              onChange={(event) => setGastName(event.target.value)}
            />
            <button
              type="submit"
              className="act-hand__adminbtn"
              data-act-admin-gast-add
              disabled={adminBusy || !gastName.trim()}
            >
              Gast hinzufügen
            </button>
          </form>
          <ul className="act-hand__adminliste" aria-label="Spieler entfernen">
            {current.players.map((player) => (
              <li key={player.id} className="act-hand__adminzeile">
                <span>
                  {player.name}
                  {player.ohneHandy ? " · ohne Handy" : ""}
                </span>
                <button
                  type="button"
                  className="act-hand__adminbtn act-hand__adminbtn--rot"
                  data-act-admin-remove={player.id}
                  aria-label={`${player.name} entfernen`}
                  disabled={adminBusy}
                  onClick={() => void adminCall({ action: "removePlayer", player: player.id })}
                >
                  Entfernen
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {current.phase === "lobby" || (current.phase === "spiel" && me?.lateJoin) ? (
        <section className="act-hand__teamwahl" data-act-team-switch aria-label="Team wählen">
          {current.phase === "spiel" ? (
            <p className="act-hand__teamwahlhinweis">Team wechseln – ein Tipp genügt.</p>
          ) : null}
          <div className="act-hand__teamlist act-hand__teamlist--gross" role="group" aria-label="Team wählen">
            {current.teams.map((team) => {
              const mine = me?.teamId === team.id;
              return (
                <button
                  key={team.id}
                  type="button"
                  className={
                    mine
                      ? "act-hand__teamoption act-hand__teamoption--gross act-hand__teamoption--aktiv"
                      : "act-hand__teamoption act-hand__teamoption--gross"
                  }
                  data-act-team-option={team.id}
                  data-team-tone={team.color}
                  aria-pressed={mine}
                  disabled={pending}
                  onClick={() => void call({ action: "team", teamId: team.id })}
                >
                  {team.figur ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="act-hand__teamsalon"
                      src={`/art/salon/figur-${team.figur}.webp`}
                      alt=""
                      width={40}
                      height={40}
                      aria-hidden="true"
                    />
                  ) : (
                    <span
                      className={`act-hand__teamsymbol act-hand__teamsymbol--${team.symbol}`}
                      style={{ background: ACTIVITY_TEAM_COLOR[team.color] ?? ACTIVITY_TEAM_COLOR.messing }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="act-hand__teamoptionname">{team.name}</span>
                </button>
              );
            })}
          </div>
          {current.phase === "lobby" ? (
            <p className="act-hand__version" data-app-version>
              {APP_VERSION_LABEL}
            </p>
          ) : null}
        </section>
      ) : (
        <p className="act-hand__version act-hand__version--fuss" data-app-version>
          {APP_VERSION_LABEL}
        </p>
      )}

      {current.phase === "lobby" ? (
        <details ref={rulesRef} className="act-hand__rules" data-act-hand-rules>
          <summary className="act-hand__rulessummary" data-act-hand-rules-toggle>
            So geht&apos;s
          </summary>
          <div className="act-hand__rulestext">
            <button
              type="button"
              className="act-hand__secondary act-hand__rulesclose"
              data-act-hand-rules-close
              onClick={() => {
                if (rulesRef.current) rulesRef.current.open = false;
              }}
            >
              Regeln schließen
            </button>
            {ACTIVITY_REGELN.map((regel) => (
              <p key={regel.titel}>
                <strong>{regel.titel}:</strong> {regel.text}
              </p>
            ))}
          </div>
        </details>
      ) : null}

      {current.jury ? (
        <section className="act-hand__jury" data-act-jury aria-live="polite">
          {current.testmodus ? <p className="act-hand__cardtest">Testrunde</p> : null}
          <p className="act-hand__jurykicker">Jury · Stimmt es?</p>
          {current.term ? (
            <p className="act-hand__juryterm" data-act-jury-term>
              {current.term.term}
            </p>
          ) : null}
          <p className="act-hand__jurycat">
            {ACTIVITY_CATEGORY_LABEL[current.jury.category]}
          </p>
          {current.jury.canVote ? (
            <>
              <p className="act-hand__juryfrage">Stimmt der Begriff?</p>
              <div className="act-hand__jurybuttons">
                <button
                  type="button"
                  className="act-hand__jurybtn act-hand__jurybtn--ok"
                  data-act-jury-ok
                  disabled={pending}
                  onClick={() => {
                    vibriere("tippen");
                    void call({ action: "jury", vote: "ok", termId: current.jury?.termId }).then(
                      (ok) => {
                        if (ok) vibriere("juryOk");
                      },
                    );
                  }}
                >
                  Stimmt (OK)
                </button>
                <button
                  type="button"
                  className="act-hand__jurybtn act-hand__jurybtn--verstoss"
                  data-act-jury-verstoss
                  disabled={pending}
                  onClick={() => {
                    vibriere("tippen");
                    void call({ action: "jury", vote: "verstoss", termId: current.jury?.termId }).then(
                      (ok) => {
                        if (ok) vibriere("juryVerstoss");
                      },
                    );
                  }}
                >
                  Verstoß / Falsch
                </button>
              </div>
              <p className="act-hand__juryhint">Ein Tipp genügt. Jede Person zählt einmal.</p>
            </>
          ) : current.jury.hasVoted ? (
            <p className="act-hand__jurywait" data-act-jury-wait>
              Stimme abgegeben:{" "}
              {current.jury.myVote === "ok" ? "Stimmt (OK)" : "Verstoß / Falsch"}. Die Jury entscheidet.
            </p>
          ) : (
            <p className="act-hand__jurywait" data-act-jury-wait>
              {current.jury.eligible
                ? "Die Abstimmung ist vorbei. Die Jury entscheidet."
                : "Die anderen stimmen ab. Schau auf den Fernseher."}
            </p>
          )}
          <ul className="act-hand__juryvoters" aria-label="Abgestimmt">
            {current.jury.voters.map((voter) => (
              <li
                key={voter.id}
                className={voter.hasVoted ? "act-hand__juryvoter is-voted" : "act-hand__juryvoter"}
                data-act-jury-voter={voter.name}
                data-voted={voter.hasVoted ? "true" : "false"}
              >
                <span className="act-hand__jurydot" aria-hidden="true" />
                <span>{voter.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
