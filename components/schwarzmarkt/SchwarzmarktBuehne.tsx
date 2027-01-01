"use client";

/**
 * SCHWARZMARKT – Verhandlungstisch am TV. Die 2D-Ebene (CSS + SVG) trägt
 * immer alle Informationen. Nur wenn WebGL verfügbar ist und keine reduzierte
 * Bewegung gewünscht wird, lädt die Seite zusätzlich die WebGL-Szene dynamisch
 * dazu; sie ist Schmuck, nie Voraussetzung.
 */
import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { SmPhase, SmReveal } from "@/lib/schwarzmarkt/types";
import { SchlossSymbol } from "./SchwarzmarktSymbole";
import "./schwarzmarkt-buehne.css";

const Koffer3D = dynamic(() => import("./Koffer3D"), { ssr: false });

/** Fängt einen WebGL-Fehler und zeigt still die 2D-Bühne. */
class BuehnenSchutz extends Component<{ children: ReactNode; rueckfall: ReactNode }, { fehler: boolean }> {
  state = { fehler: false };
  static getDerivedStateFromError(): { fehler: boolean } {
    return { fehler: true };
  }
  render() {
    return this.state.fehler ? this.props.rueckfall : this.props.children;
  }
}

export interface BuehneProps {
  phase: SmPhase | null;
  geberName: string | null;
  zielName: string | null;
  reveal: SmReveal | null;
  jetzt: number;
  wettenAnzahl: number;
  reduziert: boolean;
}

const REGEN = Array.from({ length: 14 }, (_, i) => i);

export default function SchwarzmarktBuehne(props: BuehneProps) {
  const s = sFuer(useSprache());
  const [webgl, setWebgl] = useState(false);
  const { phase, reveal, jetzt, reduziert } = props;

  useEffect(() => {
    if (reduziert) {
      setWebgl(false);
      return;
    }
    try {
      const probe = document.createElement("canvas");
      const gl = probe.getContext("webgl2") ?? probe.getContext("webgl");
      setWebgl(Boolean(gl));
    } catch {
      setWebgl(false);
    }
  }, [reduziert]);

  const revealMs = reveal ? Math.max(0, jetzt - reveal.startAt) : -1;
  const revealAktiv = phase === "KOFFER_REVEAL" && reveal !== null;
  const stille = revealAktiv && revealMs < 2000;
  const oeffnung = revealAktiv && revealMs >= 2000 && revealMs < 2600;
  const effekt = revealAktiv && revealMs >= 2600 && revealMs < 3400;
  const wetten = revealAktiv && revealMs >= 3400;
  const offen = revealAktiv && revealMs >= 2000;

  const kofferArt = reveal?.koffer ?? null;
  const gold = Boolean(offen && kofferArt === "GOLD");
  const scharf = Boolean(offen && kofferArt === "SCHARF");
  const niete = Boolean(offen && kofferArt === "NIETE");
  const vernichtet = Boolean(offen && reveal?.art === "VERNICHTET");

  const zustand = revealAktiv
    ? stille
      ? "stille"
      : oeffnung
        ? "oeffnung"
        : effekt
          ? "effekt"
          : "wetten"
    : phase === "OFFER_DECISION"
      ? "uebergabe"
      : phase === "AUCTION_ROUND"
        ? "auktion"
        : "ruhig";

  const seite: "links" | "mitte" | "rechts" =
    phase === "KOFFER_INSIGHT" ? "links" : phase === "OFFER_DECISION" ? "rechts" : "mitte";

  const klassen = [
    "smb",
    `smb--${seite}`,
    revealAktiv ? "is-reveal" : "",
    stille ? "is-stille" : "",
    offen ? "is-offen" : "",
    gold ? "is-gold" : "",
    scharf ? "is-scharf" : "",
    niete ? "is-niete" : "",
    vernichtet ? "is-vernichtet" : "",
    reduziert ? "is-ruhig" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const koffer2d = (
    <div className="smb__koffer" aria-hidden="true">
      <span className="smb__griff" />
      <span className="smb__deckel" />
      <span className="smb__korpus" />
      <span className="smb__kante" />
      <span className="smb__schloss">
        <SchlossSymbol size={64} />
      </span>
      {gold && !reduziert ? (
        <span className="smb__regen">
          {REGEN.map((i) => (
            <span key={i} className="smb__muenze" style={{ left: `${6 + i * 6.6}%`, animationDelay: `${(i % 7) * 70}ms` }} />
          ))}
        </span>
      ) : null}
      {niete && !reduziert ? <span className="smb__rauch" /> : null}
    </div>
  );

  return (
    <section
      className={klassen}
      data-sm-buehne
      data-zustand={zustand}
      data-seite={seite}
      data-reveal-t={revealAktiv ? (stille ? "stille" : oeffnung ? "oeffnung" : effekt ? "effekt" : "wetten") : ""}
      data-koffer={revealAktiv && reveal?.koffer ? reveal.koffer : ""}
    >
      <div className="smb__tisch" aria-hidden="true" />
      <div className="smb__licht" aria-hidden="true" />
      {scharf && revealMs >= 2600 ? <div className="smb__alarm" aria-hidden="true" data-sm-alarm /> : null}

      <div className="smb__platz smb__platz--geber">
        <span className="smb__platzlabel">{s("Geber")}</span>
        <span className="smb__platzname">{props.geberName ?? "—"}</span>
      </div>
      <div className="smb__platz smb__platz--ziel">
        <span className="smb__platzlabel">{s("Ziel")}</span>
        <span className="smb__platzname">{props.zielName ?? "—"}</span>
      </div>

      <div className="smb__mitte">
        {webgl && (phase === "KOFFER_INSIGHT" || phase === "OFFER_DECISION" || revealAktiv) ? (
          <BuehnenSchutz rueckfall={koffer2d}>
            <div className="smb__3d" aria-hidden="true">
              <Koffer3D seite={seite} offen={offen} zoom={revealAktiv && !stille} alarm={scharf} gold={gold} />
            </div>
          </BuehnenSchutz>
        ) : (
          koffer2d
        )}

        {vernichtet && !reduziert ? (
          <div className="smb__stempel" aria-hidden="true">
            {s("Vernichtet")}
          </div>
        ) : null}
      </div>

      <div className="smb__fuss">
        {phase === "KOFFER_INSIGHT" ? (
          <p className="smb__fusstext">{s("Der Geber prüft den Koffer am Handy.")}</p>
        ) : phase === "OFFER_DECISION" ? (
          <p className="smb__fusstext">
            {s(props.wettenAnzahl === 1 ? "Seitenwetten: {n} Wette liegt." : "Seitenwetten: {n} Wetten liegen.", {
              n: props.wettenAnzahl,
            })}
          </p>
        ) : revealAktiv ? (
          <p className="smb__fusstext">
            {stille ? s("Stille.") : offen ? (reveal?.opferName ? s("Beim Koffer: {x}", { x: reveal.opferName }) : s("Koffer geöffnet.")) : ""}
          </p>
        ) : null}
      </div>
    </section>
  );
}
