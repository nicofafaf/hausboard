"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import DishArt from "@/components/packs/DishArt";
import { dishLook } from "@/lib/packs/teller";
import {
  CHEST_BY_ID,
  HIGHLIGHT_STAGES,
  prismVariantById,
  probabilityRows,
  type ChestId,
} from "@/lib/kisten/staffel";
import type { KistenDrawView } from "@/lib/kisten/store";
import type { MythicKeyOverview } from "@/lib/mythic/store";
import { STAGE_BY_ID } from "@/lib/wochenpack/stages";

export function SoundSymbol({ on }: { on: boolean }) {
  return (
    <svg className="kk-soundicon" viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path d="M4 9.5 H8 L13 5.5 V18.5 L8 14.5 H4 Z" fill="currentColor" />
      {on ? (
        <>
          <path d="M16 9 Q18.5 12 16 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18.5 6.5 Q22.5 12 18.5 17.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <path d="M16 9.5 L21 14.5 M21 9.5 L16 14.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function SoundButton({
  on,
  onToggle,
  variant,
}: {
  on: boolean;
  onToggle: () => void;
  variant: "phone" | "tv";
}) {
  return (
    <button
      type="button"
      className={`kk-sound kk-sound--${variant}`}
      aria-pressed={on}
      onClick={onToggle}
    >
      <SoundSymbol on={on} />
      <span>{on ? "Ton an" : "Ton aus"}</span>
    </button>
  );
}

/** Offene Wahrscheinlichkeiten einer Kiste: Wort, Balken in Messing, Zahl in Prozent. */
export function KistenProbability({
  chestId,
  variant,
}: {
  chestId: ChestId;
  variant: "phone" | "tv";
}) {
  const rows = probabilityRows(chestId);
  return (
    <ul className={`kk-prob kk-prob--${variant}`} aria-label="Offene Wahrscheinlichkeiten">
      {rows.map((row) => (
        <li className="kk-prob__row" key={row.stage}>
          <span className="kk-prob__word">{row.word}</span>
          <span className="kk-prob__track" aria-hidden>
            <span
              className={`kk-prob__fill${HIGHLIGHT_STAGES.includes(row.stage) ? " is-highlight" : ""}`}
              style={{ width: `${Math.max(row.percent, 1.4)}%` }}
            />
          </span>
          <span className="kk-prob__value">
            {row.percent.toString().replace(".", ",")} %
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Schlüsselstand und Bedingungen im Konto: ehrlich offen, wenn Daten fehlen. */
export function KontoPanel({
  keys,
  variant,
}: {
  keys: MythicKeyOverview;
  variant: "phone" | "tv";
}) {
  return (
    <section className={`kk-konto kk-konto--${variant}`} aria-label="Mythic-Schlüsselstand">
      <p className="kk-konto__count">
        Mythic-Schlüssel: <strong>{keys.available}</strong>
        {keys.used > 0 ? <span> · {keys.used} verbraucht</span> : null}
      </p>
      <ul className="kk-konto__list">
        <li>
          <span className="kk-konto__label">Woche {keys.weekShare.weekKey}</span>
          <span className={`kk-konto__state is-${keys.weekShare.state}`}>
            {keys.weekShare.sentence}
          </span>
        </li>
        <li>
          <span className="kk-konto__label">Wochenpokal</span>
          <span className="kk-konto__state is-offen">{keys.weekTrophy.sentence}</span>
        </li>
      </ul>
    </section>
  );
}

/** Krone für das mythische Gericht: ruhiges Messing, keine Emojis. */
export function MythicCrown({ size = 44 }: { size?: number }) {
  return (
    <svg
      className="kk-crown"
      viewBox="0 0 64 44"
      width={size}
      height={Math.round((size * 44) / 64)}
      aria-hidden
    >
      <path
        d="M6 34 L10 12 L22 23 L32 7 L42 23 L54 12 L58 34 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path d="M8 39 H56" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="10" cy="11" r="2.4" fill="currentColor" />
      <circle cx="32" cy="6" r="2.6" fill="currentColor" />
      <circle cx="54" cy="11" r="2.4" fill="currentColor" />
    </svg>
  );
}

function formatEuro(cents: number | null): string {
  if (cents === null) return "Kosten offen";
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

/** Ergebnis: Gericht im Licht, Name, Seltenheit, Zutaten und der Einkaufs-Tipp. */
export function KistenResult({
  draw,
  variant,
  children,
}: {
  draw: KistenDrawView;
  variant: "phone" | "tv";
  children?: React.ReactNode;
}) {
  const chest = CHEST_BY_ID[draw.chestId];
  const stage = STAGE_BY_ID[draw.stage];
  const highlight = HIGHLIGHT_STAGES.includes(draw.stage);
  const prism = prismVariantById(draw.variant);
  const look = useMemo(
    () =>
      dishLook({
        id: draw.recipe.id,
        name: draw.recipe.name,
        group: draw.recipe.group,
        tags: draw.recipe.tags,
      }),
    [draw.recipe.id, draw.recipe.name, draw.recipe.group, draw.recipe.tags],
  );
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ingredients = draw.recipe.ingredients;
  const missing = ingredients.filter((ingredient) => !checked.has(ingredient.name));
  const missingNames = [...new Set(missing.map((ingredient) => ingredient.name))];

  const toggle = (name: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
    setStatus(null);
  };

  const addToShopping = async () => {
    if (busy || missingNames.length === 0) return;
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/kisten/einkauf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeId: draw.recipe.id, names: missingNames }),
      });
      const data = (await response.json()) as { added?: number; total?: number; error?: string };
      if (!response.ok) throw new Error(data.error ?? "failed");
      setStatus(
        data.added === 0
          ? "Alles stand schon auf der Einkaufsliste."
          : `${data.added} ${data.added === 1 ? "Zutat liegt" : "Zutaten liegen"} auf der Einkaufsliste.`,
      );
    } catch {
      setStatus("Die Einkaufsliste wurde nicht ergänzt. Bitte noch einmal.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      className={`kk-result kk-result--${variant} kk-result--${draw.chestId}${highlight ? " is-highlight" : ""}`}
      data-material={chest.material}
      data-chest={draw.chestId}
      aria-live="polite"
    >
      <header className="kk-result__head">
        <p className="kk-result__eyebrow">
          {chest.label} · {stage.word}
          {highlight ? " · Highlight" : ""}
        </p>
        <h2 className="kk-result__name">{draw.recipe.name}</h2>
        <p className="kk-result__meta">
          {draw.recipe.timeMinutes === null ? "Zeit offen" : `${draw.recipe.timeMinutes} Min.`}
          {" · "}
          {formatEuro(draw.recipe.costCents)}
          {" · "}
          {draw.chestId === "mythic"
            ? "Mit Mythic-Schlüssel"
            : draw.pricePaid === 0
              ? "Gratis-Zug"
              : `${draw.pricePaid} Taler`}
          {" · "}
          {chest.materialWord}
        </p>
        {prism ? (
          <p className="kk-result__variant" data-variant={prism.id}>
            <span className="kk-result__swatch" style={{ background: prism.tint }} aria-hidden />
            Farbvariante: {prism.label}
          </p>
        ) : null}
        {draw.mythic ? (
          <section className="kk-mythic" aria-label="Mythisches Gericht">
            <span className="kk-mythic__glow" aria-hidden />
            <MythicCrown size={variant === "tv" ? 72 : 52} />
            <div className="kk-mythic__text">
              <p className="kk-mythic__kicker">Mythic</p>
              <h3 className="kk-mythic__name">{draw.mythic.name}</h3>
              <p className="kk-mythic__meta">
                Mythisches Gericht mit eigener Krone
                {draw.personName ? ` · gezogen von ${draw.personName}` : ""}
              </p>
            </div>
          </section>
        ) : null}
      </header>

      <div className="kk-result__dish">
        <DishArt look={look} className="kk-result__art" title={draw.recipe.name} />
        <span className="kk-result__cone" aria-hidden />
      </div>

      <section className="kk-check" aria-labelledby={`kk-check-${draw.id}`}>
        <div className="kk-check__head">
          <h3 id={`kk-check-${draw.id}`}>Kann ich das kochen?</h3>
          <p>Tippe an, was du da hast.</p>
        </div>
        {ingredients.length === 0 ? (
          <p className="kk-quiet">Für dieses Gericht sind keine Zutaten hinterlegt.</p>
        ) : (
          <ul className="kk-check__list">
            {ingredients.map((ingredient, index) => {
              const has = checked.has(ingredient.name);
              return (
                <li key={`${ingredient.name}-${index}`}>
                  <button
                    type="button"
                    className={`kk-check__item${has ? " is-checked" : ""}`}
                    aria-pressed={has}
                    onClick={() => toggle(ingredient.name)}
                  >
                    <span className="kk-check__box" aria-hidden>
                      {has ? (
                        <svg viewBox="0 0 20 20" width="20" height="20">
                          <path
                            d="M4 10.5 L8.2 14.5 L16 5.8"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : null}
                    </span>
                    <span className="kk-check__name">{ingredient.name}</span>
                    {ingredient.quantity ? (
                      <span className="kk-check__qty">{ingredient.quantity}</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="kk-missing" aria-labelledby={`kk-missing-${draw.id}`}>
        <h3 id={`kk-missing-${draw.id}`}>Was fehlt</h3>
        {ingredients.length === 0 ? (
          <p className="kk-quiet">Nichts fehlt. Du kannst loslegen.</p>
        ) : missing.length === 0 ? (
          <p className="kk-missing__done">Nichts fehlt. Du kannst loslegen.</p>
        ) : (
          <>
            <ul className="kk-missing__list">
              {missing.map((ingredient, index) => (
                <li key={`${ingredient.name}-fehlt-${index}`}>
                  <strong>{ingredient.name}</strong>
                  {ingredient.quantity ? <span> {ingredient.quantity}</span> : null}
                </li>
              ))}
            </ul>
            <p className="kk-missing__tip">
              Tipp: Setze die fehlenden Zutaten auf die Einkaufsliste.
            </p>
            <div className="kk-missing__actions">
              <button
                type="button"
                className={`kk-btn kk-btn--primary kk-btn--${variant}`}
                onClick={() => void addToShopping()}
                disabled={busy}
              >
                {busy
                  ? "Wird eingetragen …"
                  : `Fehlende Zutaten auf die Einkaufsliste (${missingNames.length})`}
              </button>
              <Link className={`kk-btn kk-btn--quiet kk-btn--${variant}`} href="/einkauf">
                Zur Einkaufsliste
              </Link>
            </div>
          </>
        )}
        {status ? (
          <p className="kk-missing__status" role="status">
            {status}
          </p>
        ) : null}
      </section>

      {children ? <div className="kk-result__actions">{children}</div> : null}
    </article>
  );
}
