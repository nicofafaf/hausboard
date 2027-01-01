"use client";

import { DUELL_LABEL } from "@/lib/kopfgeld/content";
import { FELD_LABEL } from "@/lib/kopfgeld/felder";
import type { DuellSicht, KopfgeldTvSicht } from "@/lib/kopfgeld/types";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function Pips({ wert, gross = false }: { wert: number | null; gross?: boolean }) {
  const belegt: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const felder = wert && belegt[wert] ? belegt[wert]! : [];
  return (
    <span className={`kfdice${gross ? " kfdice--gross" : ""}${wert === null ? " is-rollend" : ""}`} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={felder.includes(i) ? "kfdice__pip is-an" : "kfdice__pip"} />
      ))}
    </span>
  );
}

function zeitS(ms: number): string {
  return String(Math.max(0, Math.ceil(ms / 1000)));
}

function DuellBuehne({ duell, sicht, now }: { duell: DuellSicht; sicht: KopfgeldTvSicht; now: number }) {
  const s = sFuer(useSprache());
  const name = (id: string | null) => (id ? (sicht.spieler.find((s) => s.id === id)?.name ?? s("Unbekannt")) : s("Niemand"));
  const titel = s(DUELL_LABEL[duell.id]);
  const angreifer = name(duell.angreiferId);
  const verteidiger = name(duell.verteidigerId);
  const introS = zeitS(duell.inputStartAt - now);
  const restS = zeitS(duell.eingabeEndetAt - now);

  if (duell.phase === "ERGEBNIS" && duell.ergebnis) {
    const e = duell.ergebnis;
    const gewinner = e.siegerId ? name(e.siegerId) : s("Gleichstand");
    const grund = s(
      e.grund === "FEHLSTART"
        ? "Fehlstart"
        : e.grund === "ZEIT"
          ? "Zeit abgelaufen"
          : e.grund === "GLEICHSTAND"
            ? "Gleichstand"
            : "Sieger",
    );
    let offen: string | null = null;
    if (e.offenbarung?.siegerWort) offen = s("Lösung: {x}", { x: e.offenbarung.siegerWort });
    else if (e.offenbarung?.zielWert !== undefined) offen = s("Tresor-Zahl: {n}", { n: e.offenbarung.zielWert });
    else if (e.offenbarung?.zielMs !== undefined) {
      offen = s("Zielzeit: {t} s", { t: (e.offenbarung.zielMs / 1000).toFixed(1) });
    } else if (duell.wuerfel) {
      const teile = Object.entries(duell.wuerfel).map(
        ([id, w]) => `${name(id)} ${w[0] + w[1] + w[2]}`,
      );
      offen = teile.join(" · ");
    } else if (e.grund === "FEHLSTART") {
      offen = s("Zu früh getippt.");
    }
    return (
      <div className="kfstage__duell kfstage__duell--ergebnis" data-duell-phase="ERGEBNIS">
        <p className="kfstage__kicker">{titel}</p>
        <p className="kfstage__sieger">{gewinner}</p>
        <p className="kfstage__sub">{grund}</p>
        {offen ? <p className="kfstage__offen">{offen}</p> : null}
      </div>
    );
  }

  if (duell.phase === "INTRO") {
    return (
      <div className="kfstage__duell" data-duell-phase="INTRO">
        <p className="kfstage__kicker">{titel}</p>
        <p className="kfstage__paar">
          {s("{x} gegen {y}", { x: angreifer, y: verteidiger })}
        </p>
        <p className="kfstage__gross">{introS}</p>
        <p className="kfstage__sub">{s("Bereit machen")}</p>
      </div>
    );
  }

  if (duell.id === "LICHTSCHLAG") {
    if (!duell.lichtAn) {
      return (
        <div className="kfstage__duell kfstage__duell--dunkel" data-duell-phase="WARTEN">
          <p className="kfstage__kicker">{titel}</p>
          <p className="kfstage__sub">{s("Noch nicht tippen.")}</p>
          <p className="kfstage__paar">
            {s("{x} gegen {y}", { x: angreifer, y: verteidiger })}
          </p>
        </div>
      );
    }
    return (
      <div className="kfstage__duell kfstage__duell--licht" data-duell-phase="EINGABE" data-licht="an">
        <p className="kfstage__licht">{s("JETZT")}</p>
        <p className="kfstage__lichtsub">{s("Auf dem Handy tippen")}</p>
      </div>
    );
  }

  const status = (
    <p className="kfstage__status">
      {angreifer}: {s(duell.abgegeben[duell.angreiferId] ? "bereit" : "wartet")} · {verteidiger}:{" "}
      {s(duell.abgegeben[duell.verteidigerId] ? "bereit" : "wartet")}
    </p>
  );

  if (duell.id === "TRESOR_ZAHL") {
    return (
      <div className="kfstage__duell" data-duell-phase="EINGABE">
        <p className="kfstage__kicker">{titel} · {restS} s</p>
        <p className="kfstage__frage">{duell.frage}</p>
        <p className="kfstage__sub">{s("Zahl am Handy eingeben")}</p>
        {status}
      </div>
    );
  }

  if (duell.id === "HERZSCHLAG_STOPP") {
    return (
      <div className="kfstage__duell" data-duell-phase="EINGABE">
        <p className="kfstage__kicker">{titel} · {restS} s</p>
        <div className="kfherz" aria-hidden="true" />
        <p className="kfstage__sub">{s("Im Takt stoppen")}</p>
        {status}
      </div>
    );
  }

  if (duell.id === "KATEGORIE_BLITZ") {
    return (
      <div className="kfstage__duell" data-duell-phase="EINGABE">
        <p className="kfstage__kicker">{titel} · {restS} s</p>
        <p className="kfstage__buchstabe">{duell.buchstabe}</p>
        <p className="kfstage__frage">{duell.frage}</p>
        <p className="kfstage__sub">{s("Begriff am Handy eingeben")}</p>
        {status}
      </div>
    );
  }

  // HOHE_KANTE
  return (
    <div className="kfstage__duell" data-duell-phase="EINGABE">
      <p className="kfstage__kicker">{titel} · {restS} s</p>
      <div className="kfstage__kante" aria-hidden="true">
        <Pips wert={4} />
        <Pips wert={5} />
        <Pips wert={6} />
      </div>
      <p className="kfstage__sub">{s("Würfel am Handy halten oder neu werfen")}</p>
      {status}
    </div>
  );
}

/** Die Bühne in der Ringmitte: was gerade passiert, groß und ruhig. */
export default function KopfgeldTvStage({ sicht, now }: { sicht: KopfgeldTvSicht; now: number }) {
  const s = sFuer(useSprache());
  const phase = sicht.phase;
  const aktiv = sicht.spieler.find((s) => s.id === sicht.aktiverId) ?? null;
  const zug = sicht.zug;
  const letztesRoh = [...sicht.ereignisse].reverse().find((e) => e.text)?.text ?? null;
  const letztes = letztesRoh ? s(letztesRoh) : null;

  if (sicht.status === "RUNNING" && phase === "MINIGAME_ACTIVE" && sicht.duell) {
    return (
      <div className="kfstage" data-phase={phase}>
        <DuellBuehne duell={sicht.duell} sicht={sicht} now={now} />
      </div>
    );
  }

  if (phase === "INTERVENTION_WINDOW" && zug) {
    const konter = zug.fenster.konter;
    const ende = konter ? konter.endetAt : zug.fenster.endetAt;
    const rest = zeitS(ende - now);
    const konterZiel = konter ? sicht.spieler.find((s) => s.id === konter.zielId) : null;
    return (
      <div className="kfstage" data-phase={phase}>
        {konter ? (
          <>
            <p className="kfstage__kicker">{s("Gegenzug")}</p>
            <p className="kfstage__gross">{rest}</p>
            <p className="kfstage__sub">{s("{x} kontert am Handy", { x: konterZiel?.name ?? s("Das Ziel") })}</p>
          </>
        ) : (
          <>
            <p className="kfstage__kicker">{s("Sabotagefenster")}</p>
            <p className="kfstage__gross">{rest}</p>
            <p className="kfstage__sub">{s("{x} ist am Zug", { x: aktiv?.name ?? s("Am Zug") })}</p>
            <p className="kfstage__status">{s("Angebote {n} von 2", { n: zug.fenster.angebote })}</p>
          </>
        )}
      </div>
    );
  }

  if (phase === "ROLL_AND_MOVE" && zug) {
    const wurf = zug.wurf;
    if (!wurf) {
      return (
        <div className="kfstage" data-phase={phase}>
          <p className="kfstage__kicker">{s("Wurf")}</p>
          <Pips wert={null} gross />
          <p className="kfstage__sub">{s("{x} würfelt am Handy", { x: aktiv?.name ?? s("Am Zug") })}</p>
        </div>
      );
    }
    const verdeckt = wurf.blind && now < wurf.ankunftAt;
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">{s("Wurf")}</p>
        {verdeckt ? (
          <>
            <p className="kfstage__gross">?</p>
            <p className="kfstage__sub">{s("Blinder Wurf")}</p>
          </>
        ) : (
          <>
            <Pips wert={wurf.effektiv} gross />
            <p className="kfstage__sub">
              {s(wurf.schritte === 1 ? "{n} Feld: {a} nach {b}" : "{n} Felder: {a} nach {b}", {
                n: wurf.schritte,
                a: wurf.von,
                b: wurf.ziel,
              })}
            </p>
            {(wurf.effektiv < wurf.wert) ? (
              <p className="kfstage__status">{s("Gewürfelt {a}, Fessel zieht 2 ab", { a: wurf.wert })}</p>
            ) : null}
          </>
        )}
      </div>
    );
  }

  if (phase === "FIELD_RESOLVE" && zug?.aufloesung) {
    const aufl = zug.aufloesung;
    const titel = s(FELD_LABEL[aufl.typ]);
    let hinweis: string | null = null;
    if (aufl.schritt === "ARENA_WAHL") hinweis = s("Ziel am Handy wählen");
    else if (aufl.schritt === "BANK_WAHL") hinweis = s("Bankstufe am Handy wählen");
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "GEWINN") hinweis = s("Bank gewonnen");
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "VERLUST") hinweis = s("Bank verloren");
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "KEIN_EINSATZ") hinweis = s("Kein Einsatz");
    else if (aufl.typ === "ZIEL") hinweis = s("Das Ziel ist erreicht");
    else if (letztes) hinweis = letztes;
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">{s("Feld {n}", { n: aufl.feldIndex })}</p>
        <p className="kfstage__titel">{titel}</p>
        {hinweis ? <p className="kfstage__frage">{hinweis}</p> : null}
      </div>
    );
  }

  if (phase === "ROUND_SUMMARY") {
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">{s("Runde {n}", { n: sicht.runde })}</p>
        <p className="kfstage__titel">{s("Runde beendet")}</p>
        <p className="kfstage__sub">{letztes ?? s("Der Nächste ist dran.")}</p>
      </div>
    );
  }

  if (phase === "FINAL_REVEAL") {
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">{s("Finale")}</p>
        <p className="kfstage__titel">{s("Abrechnung")}</p>
      </div>
    );
  }

  // TURN_START oder Übergang
  return (
    <div className="kfstage" data-phase={phase ?? "TURN_START"}>
      <p className="kfstage__kicker">{s("Am Zug")}</p>
      <p className="kfstage__titel">{aktiv?.name ?? s("Bereit")}</p>
      <p className="kfstage__sub">{letztes ?? s("Gleich geht es weiter.")}</p>
    </div>
  );
}
