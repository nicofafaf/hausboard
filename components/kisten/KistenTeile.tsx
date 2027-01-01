"use client";

import { useMemo, useState } from "react";
import DishArt from "@/components/packs/DishArt";
import { Icon, Karte, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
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
import MomentOverlay from "@/components/moments/MomentOverlay";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import { weekTrophyMoment } from "@/lib/moments/moments";

export function SoundSymbol({ on }: { on: boolean }) {
  return <Icon className="kk-soundicon" name={on ? "bell" : "close"} size={22} />;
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
  const s = sFuer(useSprache());
  return (
    <SekundaerKnopf
      type="button"
      className={`kk-sound kk-sound--${variant}`}
      aria-pressed={on}
      onClick={onToggle}
    >
      <SoundSymbol on={on} />
      <span>{on ? s("Ton an") : s("Ton aus")}</span>
    </SekundaerKnopf>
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
  const s = sFuer(useSprache());
  const rows = probabilityRows(chestId);
  return (
    <ul className={`kk-prob kk-prob--${variant}`} aria-label={s("Offene Wahrscheinlichkeiten")}>
      {rows.map((row) => (
        <li className="kk-prob__row" key={row.stage}>
          <span className="kk-prob__word">{s(row.word)}</span>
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
  const s = sFuer(useSprache());
  const [trophyOpen, setTrophyOpen] = useState(false);
  return (
    <Karte as="section" className={`kk-konto kk-konto--${variant}`} aria-label={s("Mythic-Schlüsselstand")}>
      <p className="kk-konto__count">
        {s("Mythic-Schlüssel")}
        {keys.used > 0 ? <span> · {s("{n} verbraucht", { n: keys.used })}</span> : null}
      </p>
      <Zahlenanzeige value={keys.available} label={s("Verfügbar")} unit={s("Schlüssel")} />
      <ul className="kk-konto__list">
        <li>
          <span className="kk-konto__label">{s("Woche {w}", { w: keys.weekShare.weekKey })}</span>
          <span className={`kk-konto__state is-${keys.weekShare.state}`}>
            {s(keys.weekShare.sentence)}
          </span>
        </li>
        <li className="kk-konto__pokalitem">
          <button
            type="button"
            className="kk-konto__pokal"
            aria-haspopup="dialog"
            onClick={() => setTrophyOpen(true)}
          >
            <span className="kk-konto__label">{s("Wochenpokal")}</span>
            <span className="kk-konto__state is-offen">{s(keys.weekTrophy.sentence)}</span>
          </button>
        </li>
      </ul>
      {trophyOpen ? (
        <MomentOverlay
          moment={weekTrophyMoment(null)}
          onClose={() => setTrophyOpen(false)}
          variant={variant === "tv" ? "tv" : "phone"}
        />
      ) : null}
    </Karte>
  );
}

/** Krone für das mythische Gericht: ruhiges Messing, keine Emojis. */
export function MythicCrown({ size = 44 }: { size?: number }) {
  return <Icon className="kk-crown" name="crown" size={size} variant="line" />;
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
  const s = sFuer(useSprache());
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
          ? s("Alles stand schon auf der Einkaufsliste.")
          : data.added === 1 ? s("Zutat liegt auf der Einkaufsliste.") : s("Zutaten liegen auf der Einkaufsliste."),
      );
    } catch {
      setStatus(s("Die Einkaufsliste wurde nicht ergänzt. Versuche es erneut."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Karte
      as="article"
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
          <h3 id={`kk-check-${draw.id}`}>{s("Kann ich das kochen?")}</h3>
          <p>{s("Tippe an, was du da hast.")}</p>
        </div>
        {ingredients.length === 0 ? (
          <p className="kk-quiet">{s("Für dieses Gericht sind keine Zutaten hinterlegt.")}</p>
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
                      {has ? <Icon name="check" size={18} /> : null}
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
        <h3 id={`kk-missing-${draw.id}`}>{s("Was fehlt")}</h3>
        {ingredients.length === 0 ? (
          <p className="kk-quiet">{s("Nichts fehlt. Du kannst loslegen.")}</p>
        ) : missing.length === 0 ? (
          <p className="kk-missing__done">{s("Nichts fehlt. Du kannst loslegen.")}</p>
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
              {s("Tipp: Setze die fehlenden Zutaten auf die Einkaufsliste.")}
            </p>
            <div className="kk-missing__actions">
              <PrimaerKnopf
                type="button"
                className={`kk-btn--${variant}`}
                onClick={() => void addToShopping()}
                disabled={busy}
              >
                <Icon name="list" size={18} />
                {busy
                  ? s("Wird eingetragen")
                  : s("Fehlende Zutaten auf die Einkaufsliste ({n})", { n: missingNames.length })}
              </PrimaerKnopf>
              <SekundaerKnopf className={`kk-btn--${variant}`} href="/einkauf">
                <Icon name="list" size={18} /> {s("Zur Einkaufsliste")}
              </SekundaerKnopf>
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
    </Karte>
  );
}
