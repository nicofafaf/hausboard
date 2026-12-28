"use client";

import { DUELL_LABEL } from "@/lib/kopfgeld/content";
import { FELD_LABEL } from "@/lib/kopfgeld/felder";
import type { DuellSicht, KopfgeldTvSicht } from "@/lib/kopfgeld/types";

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
  const name = (id: string | null) => (id ? (sicht.spieler.find((s) => s.id === id)?.name ?? "Unbekannt") : "Niemand");
  const titel = DUELL_LABEL[duell.id];
  const angreifer = name(duell.angreiferId);
  const verteidiger = name(duell.verteidigerId);
  const introS = zeitS(duell.inputStartAt - now);
  const restS = zeitS(duell.eingabeEndetAt - now);

  if (duell.phase === "ERGEBNIS" && duell.ergebnis) {
    const e = duell.ergebnis;
    const gewinner = e.siegerId ? name(e.siegerId) : "Gleichstand";
    const grund =
      e.grund === "FEHLSTART"
        ? "Fehlstart"
        : e.grund === "ZEIT"
          ? "Zeit abgelaufen"
          : e.grund === "GLEICHSTAND"
            ? "Gleichstand"
            : "Sieger";
    let offen: string | null = null;
    if (e.offenbarung?.siegerWort) offen = `Lösung: ${e.offenbarung.siegerWort}`;
    else if (e.offenbarung?.zielWert !== undefined) offen = `Tresor-Zahl: ${e.offenbarung.zielWert}`;
    else if (e.offenbarung?.zielMs !== undefined) {
      offen = `Zielzeit: ${(e.offenbarung.zielMs / 1000).toFixed(1).replace(".", ",")} s`;
    } else if (duell.wuerfel) {
      const teile = Object.entries(duell.wuerfel).map(
        ([id, w]) => `${name(id)} ${w[0] + w[1] + w[2]}`,
      );
      offen = teile.join(" · ");
    } else if (e.grund === "FEHLSTART") {
      offen = "Zu früh getippt.";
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
          {angreifer} gegen {verteidiger}
        </p>
        <p className="kfstage__gross">{introS}</p>
        <p className="kfstage__sub">Bereit machen</p>
      </div>
    );
  }

  if (duell.id === "LICHTSCHLAG") {
    if (!duell.lichtAn) {
      return (
        <div className="kfstage__duell kfstage__duell--dunkel" data-duell-phase="WARTEN">
          <p className="kfstage__kicker">{titel}</p>
          <p className="kfstage__sub">Noch nicht tippen.</p>
          <p className="kfstage__paar">
            {angreifer} gegen {verteidiger}
          </p>
        </div>
      );
    }
    return (
      <div className="kfstage__duell kfstage__duell--licht" data-duell-phase="EINGABE" data-licht="an">
        <p className="kfstage__licht">JETZT</p>
        <p className="kfstage__lichtsub">Auf dem Handy tippen</p>
      </div>
    );
  }

  const status = (
    <p className="kfstage__status">
      {angreifer}: {duell.abgegeben[duell.angreiferId] ? "bereit" : "wartet"} · {verteidiger}:{" "}
      {duell.abgegeben[duell.verteidigerId] ? "bereit" : "wartet"}
    </p>
  );

  if (duell.id === "TRESOR_ZAHL") {
    return (
      <div className="kfstage__duell" data-duell-phase="EINGABE">
        <p className="kfstage__kicker">{titel} · {restS} s</p>
        <p className="kfstage__frage">{duell.frage}</p>
        <p className="kfstage__sub">Zahl am Handy eingeben</p>
        {status}
      </div>
    );
  }

  if (duell.id === "HERZSCHLAG_STOPP") {
    return (
      <div className="kfstage__duell" data-duell-phase="EINGABE">
        <p className="kfstage__kicker">{titel} · {restS} s</p>
        <div className="kfherz" aria-hidden="true" />
        <p className="kfstage__sub">Im Takt stoppen</p>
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
        <p className="kfstage__sub">Begriff am Handy eingeben</p>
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
      <p className="kfstage__sub">Würfel am Handy halten oder neu werfen</p>
      {status}
    </div>
  );
}

/** Die Bühne in der Ringmitte: was gerade passiert, groß und ruhig. */
export default function KopfgeldTvStage({ sicht, now }: { sicht: KopfgeldTvSicht; now: number }) {
  const phase = sicht.phase;
  const aktiv = sicht.spieler.find((s) => s.id === sicht.aktiverId) ?? null;
  const zug = sicht.zug;
  const letztes = [...sicht.ereignisse].reverse().find((e) => e.text)?.text ?? null;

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
            <p className="kfstage__kicker">Gegenzug</p>
            <p className="kfstage__gross">{rest}</p>
            <p className="kfstage__sub">{konterZiel?.name ?? "Das Ziel"} kontert am Handy</p>
          </>
        ) : (
          <>
            <p className="kfstage__kicker">Sabotagefenster</p>
            <p className="kfstage__gross">{rest}</p>
            <p className="kfstage__sub">{aktiv?.name ?? "Am Zug"} ist am Zug</p>
            <p className="kfstage__status">Angebote {zug.fenster.angebote} von 2</p>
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
          <p className="kfstage__kicker">Wurf</p>
          <Pips wert={null} gross />
          <p className="kfstage__sub">{aktiv?.name ?? "Am Zug"} würfelt am Handy</p>
        </div>
      );
    }
    const verdeckt = wurf.blind && now < wurf.ankunftAt;
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">Wurf</p>
        {verdeckt ? (
          <>
            <p className="kfstage__gross">?</p>
            <p className="kfstage__sub">Blinder Wurf</p>
          </>
        ) : (
          <>
            <Pips wert={wurf.effektiv} gross />
            <p className="kfstage__sub">
              {wurf.schritte} {wurf.schritte === 1 ? "Feld" : "Felder"}: {wurf.von} nach {wurf.ziel}
            </p>
            {(wurf.effektiv < wurf.wert) ? (
              <p className="kfstage__status">Gewürfelt {wurf.wert}, Fessel zieht 2 ab</p>
            ) : null}
          </>
        )}
      </div>
    );
  }

  if (phase === "FIELD_RESOLVE" && zug?.aufloesung) {
    const aufl = zug.aufloesung;
    const titel = FELD_LABEL[aufl.typ];
    let hinweis: string | null = null;
    if (aufl.schritt === "ARENA_WAHL") hinweis = "Ziel am Handy wählen";
    else if (aufl.schritt === "BANK_WAHL") hinweis = "Bankstufe am Handy wählen";
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "GEWINN") hinweis = "Bank gewonnen";
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "VERLUST") hinweis = "Bank verloren";
    else if (aufl.typ === "BANK" && aufl.bankErgebnis === "KEIN_EINSATZ") hinweis = "Kein Einsatz";
    else if (aufl.typ === "ZIEL") hinweis = "Das Ziel ist erreicht";
    else if (letztes) hinweis = letztes;
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">Feld {aufl.feldIndex}</p>
        <p className="kfstage__titel">{titel}</p>
        {hinweis ? <p className="kfstage__frage">{hinweis}</p> : null}
      </div>
    );
  }

  if (phase === "ROUND_SUMMARY") {
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">Runde {sicht.runde}</p>
        <p className="kfstage__titel">Runde beendet</p>
        <p className="kfstage__sub">{letztes ?? "Der Nächste ist dran."}</p>
      </div>
    );
  }

  if (phase === "FINAL_REVEAL") {
    return (
      <div className="kfstage" data-phase={phase}>
        <p className="kfstage__kicker">Finale</p>
        <p className="kfstage__titel">Abrechnung</p>
      </div>
    );
  }

  // TURN_START oder Übergang
  return (
    <div className="kfstage" data-phase={phase ?? "TURN_START"}>
      <p className="kfstage__kicker">Am Zug</p>
      <p className="kfstage__titel">{aktiv?.name ?? "Bereit"}</p>
      <p className="kfstage__sub">{letztes ?? "Gleich geht es weiter."}</p>
    </div>
  );
}
