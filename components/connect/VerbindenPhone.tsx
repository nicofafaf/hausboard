"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import {
  CONNECT_CODE_LENGTH,
  CONNECT_ERROR_TEXT,
  CONNECT_TOKEN_HEADER,
  connectErrorReason,
  normalizeConnectCode,
} from "@/lib/connect/code";
import {
  forgetToken,
  getDeviceId,
  listTokens,
  readGuestName,
  readTabToken,
  rememberBinding,
  writeGuestName,
} from "@/lib/connect/device";
import { APP_VERSION_LABEL } from "@/lib/version";
import "./connect.css";

function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 20) || "Gast";
}

/**
 * Der eine Verbinden-Bereich am Handy: ein großes Codefeld, sonst nichts.
 * Vier Ziffern genügen – der Code vom TV bestimmt das Ziel, danach ist das
 * Handy sofort in der passenden Ansicht. QR-Codes öffnen diese Seite mit
 * ?code=… und verbinden ohne Tippen.
 *
 * Wer den Code schon einmal eingegeben hat, kommt ohne Tippen zurück in die
 * laufende Lobby. Gäste ohne Familiencode wählen einmal ihren Namen.
 */
export default function VerbindenPhone({
  initialCode,
  auto,
  qrGast = false,
  notice,
  askName,
  canResume,
  suggestions,
}: {
  initialCode: string;
  auto: boolean;
  qrGast?: boolean;
  notice: string | null;
  askName: boolean;
  canResume: boolean;
  suggestions: string[];
}) {
  const [code, setCode] = useState(normalizeConnectCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calm, setCalm] = useState<string | null>(notice);
  const [ready, setReady] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [nameStep, setNameStep] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const autoDone = useRef(false);
  const resumeDone = useRef(false);

  useEffect(() => {
    setReady(true);
    setNameInput((current) => current || readGuestName());
  }, []);

  const redeem = useCallback(async (value: string, name: string | null) => {
    setBusy(true);
    setError(null);
    const oldToken = readTabToken();
    try {
      const res = await fetch("/api/connect/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code: value,
          name: name ?? undefined,
          deviceId: getDeviceId(),
          replaceToken: oldToken ?? undefined,
          qrGast: qrGast || undefined,
        }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        href?: string;
        error?: string;
        reason?: string | null;
        bindingToken?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.href) {
        const key = connectErrorReason(res.status, data?.reason);
        setError(data?.error ?? CONNECT_ERROR_TEXT[key]);
        setBusy(false);
        return;
      }
      if (data.bindingToken) {
        if (oldToken && oldToken !== data.bindingToken) forgetToken(oldToken);
        rememberBinding(data.bindingToken);
      }
      window.location.assign(data.href);
    } catch {
      setError(CONNECT_ERROR_TEXT.offline);
      setBusy(false);
    }
  }, [qrGast]);

  const submit = useCallback(
    async (raw: string) => {
      if (busy) return;
      const value = normalizeConnectCode(raw);
      if (value.length === 0) {
        setError(CONNECT_ERROR_TEXT.empty);
        return;
      }
      if (value.length < CONNECT_CODE_LENGTH) {
        setError(CONNECT_ERROR_TEXT.incomplete);
        return;
      }
      if (askName && !readGuestName()) {
        // QR am TV gescannt: sofort verbunden, ohne Namensformular. Der Name
        // lässt sich am TV in der Lobby ändern.
        if (auto && normalizeConnectCode(initialCode).length === CONNECT_CODE_LENGTH) {
          await redeem(value, "Gast");
          return;
        }
        setError(null);
        setNameStep(value);
        return;
      }
      await redeem(value, askName ? readGuestName() : null);
    },
    [askName, auto, busy, initialCode, redeem],
  );

  const confirmName = useCallback(async () => {
    if (!nameStep || busy) return;
    const name = cleanName(nameInput);
    writeGuestName(name);
    await redeem(nameStep, name);
  }, [busy, nameInput, nameStep, redeem]);

  // Schon einmal verbunden? Dann direkt zurück in die laufende Lobby, ohne Code.
  // Nach „Lobby schließen“ bleibt das Token still gemerkt: Öffnet der TV eine
  // neue Partie, folgt das Handy von selbst dorthin.
  useEffect(() => {
    if (!ready || !canResume || resumeDone.current || busy) return;
    if (auto) {
      resumeDone.current = true;
      return;
    }
    if (normalizeConnectCode(initialCode).length === CONNECT_CODE_LENGTH) return;
    resumeDone.current = true;
    const tokens = listTokens();
    if (tokens.length === 0) return;
    let alive = true;
    let retry: number | null = null;
    const versuche = async () => {
      if (!alive) return;
      setResuming(true);
      let endedReason: string | null = null;
      for (const token of listTokens()) {
        if (!alive) return;
        try {
          const res = await fetch("/api/connect/resume", {
            method: "POST",
            headers: { "content-type": "application/json", [CONNECT_TOKEN_HEADER]: token },
            body: JSON.stringify({ token }),
            cache: "no-store",
          });
          const data = (await res.json().catch(() => null)) as {
            state?: string;
            href?: string;
            reason?: string | null;
          } | null;
          if (!alive) return;
          if (data?.state === "bound" && data.href) {
            rememberBinding(token);
            window.location.replace(data.href);
            return;
          }
          if (data?.state === "ended") {
            // Auf der Beendet-Seite (Hinweis vom TV) Token behalten und leise
            // weiterfragen, bis der TV eine neue Lobby öffnet.
            if (notice) {
              endedReason = data.reason ?? "ended";
              continue;
            }
            forgetToken(token);
            endedReason = data.reason ?? "ended";
            continue;
          }
          if (data?.state === "unauthenticated") break;
        } catch {
          // Kein Netz: das Codefeld bleibt als ruhiger Rückfallweg.
          break;
        }
      }
      if (!alive) return;
      setResuming(false);
      if (endedReason) {
        setCalm(
          notice ??
            (endedReason === "released" ? "Die Verbindung wurde gelöst." : "Die Lobby ist beendet."),
        );
      }
      if (notice && listTokens().length > 0) {
        retry = window.setTimeout(() => void versuche(), 2000);
      }
    };
    void versuche();
    return () => {
      alive = false;
      if (retry !== null) window.clearTimeout(retry);
    };
  }, [auto, busy, canResume, initialCode, notice, ready]);

  // QR-Code am TV: Code ist schon in der Adresse und verbindet sofort.
  useEffect(() => {
    if (!auto || autoDone.current) return;
    if (normalizeConnectCode(initialCode).length !== CONNECT_CODE_LENGTH) return;
    autoDone.current = true;
    void submit(initialCode);
  }, [auto, initialCode, submit]);

  const chips = Array.from(new Set([...suggestions, "Gast"])).filter(Boolean);

  return (
    <main className="verbinden" data-verbinden-ready={ready ? "true" : "false"}>
      <div className="verbinden__inner">
        <header className="verbinden__head">
          <p className="verbinden__brand">
            <span className="verbinden__mark" aria-hidden="true" />
            HAUSBOARD
          </p>
          <TvClock className="verbinden__clock" />
        </header>

        <section>
          <h1 className="verbinden__title">{nameStep ? "Dein Name" : "Verbinden"}</h1>
          <span className="verbinden__rule" aria-hidden="true" />
        </section>

        {calm && !nameStep ? (
          <p className="verbinden__notice" role="status" data-verbinden-notice>
            {calm}
          </p>
        ) : null}

        {nameStep ? (
          <form
            className="verbinden__form"
            data-verbinden-name-step
            onSubmit={(event) => {
              event.preventDefault();
              void confirmName();
            }}
          >
            <label className="verbinden__label" htmlFor="verbinden-name">
              Wie heißt du?
              <input
                id="verbinden-name"
                name="name"
                className="verbinden__input verbinden__nameinput"
                type="text"
                autoComplete="nickname"
                maxLength={20}
                value={nameInput}
                autoFocus
                placeholder="Name"
                aria-label="Dein Name"
                data-verbinden-name-input
                onChange={(event) => setNameInput(event.target.value)}
              />
            </label>
            <div className="verbinden__suggestions" role="group" aria-label="Vorschläge">
              {chips.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  className={entry === nameInput ? "verbinden__chip is-active" : "verbinden__chip"}
                  data-verbinden-name-suggestion={entry}
                  onClick={() => setNameInput(entry)}
                >
                  {entry}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="verbinden__go"
              disabled={busy}
              data-verbinden-name-submit
            >
              {busy ? "Verbinde …" : "Weiter"}
            </button>
            {error ? (
              <p className="verbinden__error" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              className="verbinden__unbind"
              data-verbinden-name-back
              onClick={() => {
                setNameStep(null);
                setError(null);
              }}
            >
              Zurück
            </button>
          </form>
        ) : (
          <form
            className="verbinden__form"
            action="/verbinden"
            method="get"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(code);
            }}
          >
            <label className="verbinden__label" htmlFor="verbinden-code">
              Code
              <input
                id="verbinden-code"
                name="code"
                className="verbinden__input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={CONNECT_CODE_LENGTH}
                value={code}
                autoFocus
                placeholder="0000"
                aria-label={`Code am TV, ${code.length} von ${CONNECT_CODE_LENGTH} Ziffern`}
                onChange={(event) => {
                  setError(null);
                  setCalm(null);
                  const next = normalizeConnectCode(event.target.value);
                  setCode(next);
                  // Vier Ziffern: sofort verbinden, ohne zusätzlichen Tipp.
                  if (next.length === CONNECT_CODE_LENGTH) void submit(next);
                }}
              />
            </label>

            {busy ? (
              <p className="verbinden__status" role="status">
                Verbinde …
              </p>
            ) : resuming ? (
              <p className="verbinden__status" role="status" data-verbinden-resuming>
                Zurück in die Lobby …
              </p>
            ) : null}

            {error ? (
              <p className="verbinden__error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        )}

        <p className="verbinden__version" data-app-version>
          {APP_VERSION_LABEL}
        </p>
      </div>
    </main>
  );
}
