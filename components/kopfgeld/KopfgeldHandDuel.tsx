"use client";

import { useEffect, useRef, useState } from "react";
import { DUELL_LABEL } from "@/lib/kopfgeld/content";
import type { DuellSicht, KopfgeldAktion, KopfgeldHandSicht } from "@/lib/kopfgeld/types";

function nonceFuer(prefix: string): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return `${prefix}-${c.randomUUID()}`.slice(0, 78);
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

function zeitS(ms: number): string {
  return String(Math.max(0, Math.ceil(ms / 1000)));
}

function Wuerfel({ werte }: { werte: [number, number, number] }) {
  return (
    <span className="kfhand__wuerfelbild" aria-label={`Würfel ${werte.join(", ")}`}>
      {werte.map((w, i) => (
        <span key={i} className="kfhand__wuerfelzahl">
          {w}
        </span>
      ))}
    </span>
  );
}

/**
 * Mini-Duell am Handy. Nur die eigene Eingabe ist sichtbar; die Gegenseite
 * bekommt ihre Werte nie. Der Server entscheidet über Sieg, Zeit und Strafe.
 */
export default function KopfgeldHandDuel({
  duell,
  sicht,
  meId,
  now,
  act,
  busy,
  fehler,
}: {
  duell: DuellSicht;
  sicht: KopfgeldHandSicht;
  meId: string;
  now: number;
  act: (aktion: KopfgeldAktion) => Promise<boolean>;
  busy: boolean;
  fehler: string | null;
}) {
  const name = (id: string | null) => (id ? (sicht.spieler.find((s) => s.id === id)?.name ?? "Unbekannt") : "Niemand");
  const titel = DUELL_LABEL[duell.id];
  const teilnehmer = duell.angreiferId === meId || duell.verteidigerId === meId;
  const gegnerId = duell.angreiferId === meId ? duell.verteidigerId : duell.angreiferId;
  const abgegeben = Boolean(duell.abgegeben[meId]);

  const [zahl, setZahl] = useState("");
  const [wort, setWort] = useState("");
  const [maske, setMaske] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const tapLaeuft = useRef(false);
  const [tapGesendet, setTapGesendet] = useState(false);

  useEffect(() => {
    if (duell.phase === "INTRO" || duell.phase === "ERGEBNIS") {
      setTapGesendet(false);
    }
    if (duell.phase === "INTRO") {
      setZahl("");
      setWort("");
      setMaske([false, false, false]);
    }
  }, [duell.id, duell.phase]);

  if (duell.phase === "ERGEBNIS" && duell.ergebnis) {
    const e = duell.ergebnis;
    const gewinner = e.siegerId ? name(e.siegerId) : null;
    const meinSieg = e.siegerId === meId;
    const kopftitel = e.siegerId ? (meinSieg ? "Gewonnen" : "Verloren") : "Gleichstand";
    const grund =
      e.grund === "FEHLSTART"
        ? "Fehlstart"
        : e.grund === "ZEIT"
          ? "Zeit abgelaufen"
          : e.grund === "GLEICHSTAND"
            ? "Gleichstand"
            : gewinner
              ? `${gewinner} gewinnt`
              : "Entschieden";
    let detail: string | null = null;
    if (e.offenbarung?.siegerWort) detail = `Lösung: ${e.offenbarung.siegerWort}`;
    else if (e.offenbarung?.zielWert !== undefined) detail = `Tresor-Zahl: ${e.offenbarung.zielWert}`;
    else if (e.offenbarung?.zielMs !== undefined) {
      detail = `Zielzeit: ${(e.offenbarung.zielMs / 1000).toFixed(1).replace(".", ",")} s`;
    } else if (duell.wuerfel) {
      detail = Object.entries(duell.wuerfel)
        .map(([id, w]) => `${name(id)}: ${w[0]} ${w[1]} ${w[2]}`)
        .join(" · ");
    } else if (e.grund === "FEHLSTART") {
      detail = "Zu früh getippt.";
    }
    return (
      <div
        className={`kfhand__duell kfhand__duell--ergebnis${meinSieg ? " is-sieg" : ""}`}
        data-duell={duell.id}
        data-duell-phase="ERGEBNIS"
      >
        <p className="kfhand__kicker">{titel}</p>
        <h2 className="kfhand__duelltitel">{kopftitel}</h2>
        <p className="kfhand__duellzeile">{grund}</p>
        {detail ? <p className="kfhand__duellzeile">{detail}</p> : null}
        <p className="kfhand__hinweis">Der TV zeigt das Ergebnis.</p>
      </div>
    );
  }

  if (!teilnehmer) {
    const introS = zeitS(duell.inputStartAt - now);
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase={duell.phase}>
        <p className="kfhand__kicker">{titel}</p>
        <h2 className="kfhand__duelltitel">
          {name(duell.angreiferId)} gegen {name(duell.verteidigerId)}
        </h2>
        {duell.phase === "INTRO" ? (
          <p className="kfhand__duellzeile">Bereit in {introS} s</p>
        ) : duell.id === "LICHTSCHLAG" ? (
          <p className="kfhand__duellzeile">{duell.lichtAn ? "Jetzt tippen!" : "Warten auf das Licht."}</p>
        ) : duell.id === "KATEGORIE_BLITZ" ? (
          <p className="kfhand__duellzeile">
            {duell.buchstabe} · {duell.frage}
          </p>
        ) : (
          <p className="kfhand__duellzeile">{duell.frage}</p>
        )}
        <p className="kfhand__hinweis">Du schaust zu. Schau auf den Fernseher.</p>
      </div>
    );
  }

  if (duell.phase === "INTRO") {
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="INTRO">
        <p className="kfhand__kicker">{titel}</p>
        <h2 className="kfhand__duelltitel">Bereit machen</h2>
        <p className="kfhand__duellzeile">
          Du gegen {name(gegnerId)}. Gleich geht es los.
        </p>
        <p className="kfhand__countdown">{zeitS(duell.inputStartAt - now)}</p>
        <p className="kfhand__hinweis">Schau auf den Fernseher.</p>
      </div>
    );
  }

  if (duell.id === "LICHTSCHLAG") {
    const tap = async () => {
      if (tapLaeuft.current || tapGesendet || busy) return;
      tapLaeuft.current = true;
      setTapGesendet(true);
      const id = nonceFuer("tap");
      const ok = await act({ type: "DUEL_INPUT", art: "TAP", nonce: id, actionId: id });
      tapLaeuft.current = false;
      if (!ok) setTapGesendet(false);
    };
    if (abgegeben || tapGesendet) {
      return (
        <div className="kfhand__duell" data-duell={duell.id} data-duell-phase={duell.phase}>
          <p className="kfhand__kicker">{titel}</p>
          <h2 className="kfhand__duelltitel">Getippt</h2>
          <p className="kfhand__hinweis">Warte auf die Auswertung.</p>
        </div>
      );
    }
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase={duell.phase}>
        <p className="kfhand__kicker">{titel}</p>
        <p className="kfhand__duellzeile">
          {duell.lichtAn ? "Das Licht ist an!" : "Noch nicht tippen. Warte auf das Licht."}
        </p>
        <button
          type="button"
          className={`kfhand__tap${duell.lichtAn ? " is-licht" : ""}`}
          data-duell-tap
          aria-label="Jetzt tippen"
          onPointerDown={(event) => {
            event.preventDefault();
            void tap();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              void tap();
            }
          }}
        >
          {duell.lichtAn ? "JETZT" : "TIPPEN"}
        </button>
        <p className="kfhand__hinweis">Ein Tipp zählt. Zu früh ist ein Fehlstart.</p>
      </div>
    );
  }

  if (duell.id === "TRESOR_ZAHL") {
    if (abgegeben) {
      return (
        <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
          <p className="kfhand__kicker">{titel}</p>
          <h2 className="kfhand__duelltitel">Abgegeben</h2>
          <p className="kfhand__duellzeile">Deine Zahl: {duell.eigeneEingabe?.wert ?? "–"}</p>
          <p className="kfhand__hinweis">Warte auf {name(gegnerId)}.</p>
        </div>
      );
    }
    const senden = async () => {
      const wert = Number(zahl.replace(",", "."));
      if (!zahl.trim() || !Number.isFinite(wert)) return;
      const id = nonceFuer("zahl");
      await act({ type: "DUEL_INPUT", art: "ZAHL", wert, nonce: id, actionId: id });
    };
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
        <p className="kfhand__kicker">{titel} · {zeitS(duell.eingabeEndetAt - now)} s</p>
        <h2 className="kfhand__frage">{duell.frage}</h2>
        <label className="kfhand__feld">
          <span>Deine Schätzung</span>
          <input
            className="kfhand__input"
            inputMode="decimal"
            type="text"
            autoComplete="off"
            value={zahl}
            onChange={(event) => setZahl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void senden();
              }
            }}
            aria-label="Zahl eingeben"
          />
        </label>
        <button type="button" className="kfhand__aktion" disabled={busy || !zahl.trim()} onClick={() => void senden()}>
          Zahl abgeben
        </button>
        {fehler ? <p className="kfhand__fehler" role="alert">{fehler}</p> : null}
      </div>
    );
  }

  if (duell.id === "HERZSCHLAG_STOPP") {
    if (abgegeben) {
      const gestoppt = duell.eigeneEingabe ? (duell.eigeneEingabe.empfangenAt - duell.inputStartAt) / 1000 : null;
      return (
        <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
          <p className="kfhand__kicker">{titel}</p>
          <h2 className="kfhand__duelltitel">Gestoppt</h2>
          {gestoppt !== null ? (
            <p className="kfhand__duellzeile">Bei {gestoppt.toFixed(2).replace(".", ",")} s</p>
          ) : null}
          <p className="kfhand__hinweis">Warte auf {name(gegnerId)}.</p>
        </div>
      );
    }
    const gestoppt = Math.max(0, now - duell.inputStartAt) / 1000;
    const stoppen = async () => {
      const id = nonceFuer("stop");
      await act({ type: "DUEL_INPUT", art: "STOP", nonce: id, actionId: id });
    };
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
        <p className="kfhand__kicker">{titel} · {zeitS(duell.eingabeEndetAt - now)} s</p>
        <p className="kfhand__herzzeit" data-herzzeit>
          {gestoppt.toFixed(2).replace(".", ",")} s
        </p>
        <p className="kfhand__duellzeile">Stoppe im Takt. Der TV pulsiert als Taktgeber.</p>
        <button type="button" className="kfhand__aktion kfhand__aktion--stopp" disabled={busy} onClick={() => void stoppen()}>
          Stopp
        </button>
        {fehler ? <p className="kfhand__fehler" role="alert">{fehler}</p> : null}
      </div>
    );
  }

  if (duell.id === "HOHE_KANTE") {
    const augen = duell.eigeneWuerfel ?? ([1, 1, 1] as [number, number, number]);
    const senden = async () => {
      const id = nonceFuer("wuerfel");
      await act({ type: "DUEL_INPUT", art: "WUERFEL", maske, nonce: id, actionId: id });
    };
    if (abgegeben) {
      return (
        <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
          <p className="kfhand__kicker">{titel}</p>
          <h2 className="kfhand__duelltitel">Gehalten</h2>
          <Wuerfel werte={augen} />
          <p className="kfhand__hinweis">Warte auf {name(gegnerId)}.</p>
        </div>
      );
    }
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
        <p className="kfhand__kicker">{titel} · {zeitS(duell.eingabeEndetAt - now)} s</p>
        <h2 className="kfhand__duelltitel">Deine Würfel</h2>
        <p className="kfhand__duellzeile">Antippen heißt neu werfen. Nicht angetippt bleibt liegen.</p>
        <div className="kfhand__wuerfelwahl" role="group" aria-label="Würfel neu werfen">
          {augen.map((wert, i) => (
            <button
              key={i}
              type="button"
              className={`kfhand__wuerfelknopf${maske[i] ? " is-neu" : ""}`}
              aria-pressed={maske[i]}
              aria-label={`Würfel ${i + 1}: ${wert}${maske[i] ? ", neu werfen" : ", halten"}`}
              onClick={() =>
                setMaske((alt) => {
                  const neu: [boolean, boolean, boolean] = [alt[0], alt[1], alt[2]];
                  neu[i] = !neu[i];
                  return neu;
                })
              }
            >
              <span className="kfhand__wuerfelzahl">{wert}</span>
              <span className="kfhand__wuerfelwort">{maske[i] ? "Neu" : "Halten"}</span>
            </button>
          ))}
        </div>
        <button type="button" className="kfhand__aktion" disabled={busy} onClick={() => void senden()}>
          {maske.some(Boolean) ? "Neu werfen und halten" : "So halten"}
        </button>
        {fehler ? <p className="kfhand__fehler" role="alert">{fehler}</p> : null}
      </div>
    );
  }

  // KATEGORIE_BLITZ
  if (abgegeben) {
    return (
      <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
        <p className="kfhand__kicker">{titel}</p>
        <h2 className="kfhand__duelltitel">Abgegeben</h2>
        <p className="kfhand__duellzeile">Dein Wort: {duell.eigeneEingabe?.text ?? "–"}</p>
        <p className="kfhand__hinweis">Warte auf {name(gegnerId)}.</p>
      </div>
    );
  }
  const senden = async () => {
    const text = wort.trim();
    if (!text) return;
    const id = nonceFuer("wort");
    await act({ type: "DUEL_INPUT", art: "WORT", text, nonce: id, actionId: id });
  };
  return (
    <div className="kfhand__duell" data-duell={duell.id} data-duell-phase="EINGABE">
      <p className="kfhand__kicker">{titel} · {zeitS(duell.eingabeEndetAt - now)} s</p>
      <p className="kfhand__blitz">{duell.buchstabe}</p>
      <h2 className="kfhand__frage">{duell.frage}</h2>
      {duell.versuche > 0 ? (
        <p className="kfhand__hinweis">Versuch {duell.versuche + 1} · das Wort passt noch nicht.</p>
      ) : null}
      <label className="kfhand__feld">
        <span>Begriff mit {duell.buchstabe}</span>
        <input
          className="kfhand__input"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          value={wort}
          onChange={(event) => setWort(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void senden();
            }
          }}
          aria-label="Begriff eingeben"
        />
      </label>
      <button type="button" className="kfhand__aktion" disabled={busy || !wort.trim()} onClick={() => void senden()}>
        Wort senden
      </button>
      {fehler ? <p className="kfhand__fehler" role="alert">{fehler}</p> : null}
    </div>
  );
}
