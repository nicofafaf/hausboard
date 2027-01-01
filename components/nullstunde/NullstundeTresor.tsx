"use client";

/**
 * NULLSTUNDE – Tresor-Bühne am TV. Die 2D-Ebene (CSS-3D + SVG + Keyarts) trägt
 * immer alle Informationen. Nur wenn WebGL verfügbar ist und keine reduzierte
 * Bewegung gewünscht wird, lädt die Seite zusätzlich die WebGL-Szene dynamisch
 * dazu; sie ist Schmuck, nie Voraussetzung.
 */
import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { SicherungSymbol, ZylinderSymbol } from "./NullstundeSymbole";
import "./nullstunde-buehne.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const NullstundeTresor3D = dynamic(() => import("./NullstundeTresor3D"), { ssr: false });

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

export interface TresorBuehneProps {
  zylinder: number;
  aufgedeckt: (number | null)[];
  zylinderAufgedeckt: number;
  sicherungen: number;
  sicherungenMax: number;
  /** Falsche Ziffer gerade eben: warmes Alarmlicht. */
  alarm: boolean;
  /** Abstimmung läuft: abgedunkelt, Timer friert ein. */
  lockdown: boolean;
  /** Runde gewonnen: Tresor offen. */
  offen: boolean;
  /** Saboteur entlarvt. */
  entlarvt: boolean;
  /** Runde verloren: Tresor zu, Rauch. */
  verloren: boolean;
  zugriffName: string | null;
  zugriffRestS: number | null;
  reduziert: boolean;
  /** Text unter der Bühne (Ticker). */
  children?: ReactNode;
}

export default function NullstundeTresor(props: TresorBuehneProps) {
  const s = sFuer(useSprache());
  const [webgl, setWebgl] = useState(false);

  useEffect(() => {
    if (props.reduziert) {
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
  }, [props.reduziert]);

  const n = props.zylinder;
  const klasse = [
    "nsb",
    props.alarm ? "is-alarm" : "",
    props.lockdown ? "is-lockdown" : "",
    props.offen ? "is-offen" : "",
    props.entlarvt ? "is-entlarvt" : "",
    props.verloren ? "is-verloren" : "",
    props.reduziert ? "is-ruhig" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const hintergrund = props.entlarvt || props.offen
    ? "/kulissen/nullstunde/nullstunde-oeffnung.jpg"
    : props.lockdown || props.alarm || props.verloren
      ? "/kulissen/nullstunde/nullstunde-lockdown.jpg"
      : "/kulissen/nullstunde/nullstunde-tresor.jpg";

  return (
    <section
      className={klasse}
      data-nullstunde-buehne
      data-zustand={props.entlarvt || props.offen ? "offen" : props.lockdown ? "lockdown" : props.alarm ? "alarm" : "ruhig"}
      data-sicherungen={props.sicherungen}
      data-zylinder-aufgedeckt={props.zylinderAufgedeckt}
    >
      <div className="nsb__bg" style={{ backgroundImage: `url(${hintergrund})` }} aria-hidden="true" />
      <div className="nsb__schleier" aria-hidden="true" />

      <div className="nsb__buehne">
        {webgl ? (
          <BuehnenSchutz
            rueckfall={
              <div className="nsb__tuer" aria-hidden="true">
                <ZylinderSymbol size={140} />
              </div>
            }
          >
            <div className="nsb__3d" aria-hidden="true">
              <NullstundeTresor3D
                zylinder={n}
                aufgedeckt={props.aufgedeckt}
                sicherungen={props.sicherungen}
                sicherungenMax={props.sicherungenMax}
                alarm={props.alarm}
                lockdown={props.lockdown}
                offen={props.offen || props.entlarvt}
              />
            </div>
          </BuehnenSchutz>
        ) : (
          <div className="nsb__tuer" aria-hidden="true">
            <ZylinderSymbol size={160} />
          </div>
        )}

        <div className="nsb__zylinder" role="list" aria-label={`Zahlenschlösser, ${props.zylinderAufgedeckt} von ${n} offen`}>
          {Array.from({ length: n }, (_, i) => {
            const wert = props.aufgedeckt[i];
            const offen = wert !== null && wert !== undefined;
            const aktuell = i === props.zylinderAufgedeckt && !props.offen && !props.entlarvt;
            return (
              <div
                key={i}
                role="listitem"
                className={`nsb__zyl${offen ? " is-offen" : ""}${aktuell ? " is-aktuell" : ""}`}
                data-zylinder={i + 1}
                data-wert={offen ? wert : ""}
              >
                <span className="nsb__zylkopf">
                  <ZylinderSymbol size={30} />
                  <span>{s("Zylinder {n}", { n: i + 1 })}</span>
                </span>
                <span className="nsb__zylwert" aria-label={offen ? s("Ziffer {w}", { w: wert }) : s("noch verdeckt")}>
                  {offen ? wert : "?"}
                </span>
              </div>
            );
          })}
        </div>

        <div className="nsb__sicherungen" role="img" aria-label={s("Sicherungen: {n} von {m}", { n: props.sicherungen, m: props.sicherungenMax })} data-sicherungen={props.sicherungen}>
          {Array.from({ length: props.sicherungenMax }, (_, i) => (
            <span key={i} className={`nsb__sich${i < props.sicherungen ? " is-an" : " is-aus"}`}>
              <SicherungSymbol size={40} an={i < props.sicherungen} />
            </span>
          ))}
          <span className="nsb__sichtext">
            {s("{n} von {m} Sicherungen", { n: props.sicherungen, m: props.sicherungenMax })}
          </span>
        </div>
      </div>

      {props.zugriffName ? (
        <div className="nsb__zugriff" role="status" data-nullstunde-zugriff>
          <span className="nsb__zugriffkicker">Eingabe übernommen</span>
          <span className="nsb__zugriffname">{props.zugriffName}</span>
          {props.zugriffRestS !== null ? <span className="nsb__zugriffzeit">{props.zugriffRestS} s</span> : null}
        </div>
      ) : null}

      {props.offen ? (
        <div className="nsb__banner" data-nullstunde-banner="OFFEN">
          <p className="nsb__bannerkicker">Loyalisten-Sieg</p>
          <p className="nsb__bannertitel">Der Tresor ist offen.</p>
        </div>
      ) : null}
      {props.entlarvt ? (
        <div className="nsb__banner" data-nullstunde-banner="ENTLARVT">
          <p className="nsb__bannerkicker">Loyalisten-Sieg</p>
          <p className="nsb__bannertitel">Der Saboteur ist entlarvt.</p>
        </div>
      ) : null}
      {props.verloren && !props.lockdown ? (
        <div className="nsb__banner nsb__banner--dark" data-nullstunde-banner="ZERSTOERT">
          <p className="nsb__bannerkicker">Saboteur-Sieg</p>
          <p className="nsb__bannertitel">Der Tresor bleibt zu.</p>
        </div>
      ) : null}

      {props.children ? <div className="nsb__ticker">{props.children}</div> : null}
    </section>
  );
}
