"use client";

/**
 * W6 P11: Kleines Formular für einen Eurobetrag an einer Aufgabe oder einem
 * Einkauf. Ruhig, 16 px, Ziel ≥ 44 px, Messing nur als Fokusrand.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setzeAufgabeKostenAction, setzeEinkaufKostenAction } from "@/lib/haushalt/ausgabenActions";
import { centsZuEingabe } from "@/lib/haushalt/ausgaben";
import { t } from "@/lib/i18n/sprache";
import { sFuer } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";
import "./ausgaben-betrag.css";

export default function AusgabenBetrag({
  art,
  id,
  titel,
  cents,
  sprache = "de",
  startFehler,
}: {
  art: "aufgabe" | "einkauf";
  id: string;
  titel: string;
  cents: number | null;
  /** W8 P1: Formulartexte in der gewählten Sprache. */
  sprache?: Sprache;
  /** W11 P2: Nur für die gated Testseite – zeigt einen echten Fehlertext von Anfang an. */
  startFehler?: string | null;
}) {
  const router = useRouter();
  const tr = (key: string) => t(sprache, key);
  const s = sFuer(sprache);
  const [wert, setWert] = useState(() => centsZuEingabe(cents));
  const [fehler, setFehler] = useState<string | null>(() => (startFehler ? s(startFehler) : null));
  const [fertig, setFertig] = useState(false);
  const [pending, startTransition] = useTransition();

  function speichern() {
    setFehler(null);
    setFertig(false);
    startTransition(async () => {
      const data = new FormData();
      if (art === "aufgabe") data.set("taskId", id);
      else data.set("itemId", id);
      data.set("betrag", wert);
      const result = art === "aufgabe" ? await setzeAufgabeKostenAction(data) : await setzeEinkaufKostenAction(data);
      if (!result.ok) {
        // W11 P2: Fehlertexte der Server-Action über das Wörterbuch in DE/EN.
        setFehler(s(result.error));
        return;
      }
      setWert(centsZuEingabe(result.cents));
      setFertig(true);
      router.refresh();
    });
  }

  const feldId = `betrag-${art}-${id}`;
  return (
    <form
      className="ausgabebetrag"
      data-ausgaben-betrag={art}
      data-ausgaben-id={id}
      onSubmit={(event) => {
        event.preventDefault();
        speichern();
      }}
    >
      <label className="ausgabebetrag__label" htmlFor={feldId}>
        <span className="ausgabebetrag__titel">{titel}</span>
        <span className="ausgabebetrag__hinweis">{tr("betrag.kosten")}</span>
      </label>
      <div className="ausgabebetrag__zeile">
        <input
          id={feldId}
          className="ausgabebetrag__feld"
          type="text"
          inputMode="decimal"
          placeholder="0,00"
          value={wert}
          maxLength={9}
          autoComplete="off"
          onChange={(event) => {
            setWert(event.target.value);
            setFertig(false);
          }}
        />
        <button type="submit" className="ausgabebetrag__knopf" disabled={pending}>
          {pending ? tr("betrag.speichert") : tr("betrag.speichern")}
        </button>
      </div>
      {fehler ? (
        <p className="ausgabebetrag__fehler" role="alert">
          {fehler}
        </p>
      ) : null}
      {fertig && !fehler ? (
        <p className="ausgabebetrag__ok" role="status">
          {tr("betrag.gespeichert")}
        </p>
      ) : null}
    </form>
  );
}
