"use client";

import { useState } from "react";
import DishArt from "@/components/packs/DishArt";
import DishSheet from "@/components/packs/DishSheet";
import MissingSheet from "./MissingSheet";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import { cardForRow, type CookbookRow } from "@/lib/kochbuch/cookbook";
import { lookForCard, type PackCardView } from "@/lib/packs/cards";

/**
 * Die Kochbuch-Liste: Teller klein, Name, Kategorie, Zeit und eine Marke.
 * Antippen öffnet den Inspektor aus Runde V, „Fehlt was“ die fehlenden
 * Zutaten.
 */
export default function CookbookList({ rows }: { rows: CookbookRow[] }) {
  const [sheet, setSheet] = useState<{
    card: PackCardView;
    canCook: boolean;
    missing: string[];
  } | null>(null);
  const [missingRow, setMissingRow] = useState<CookbookRow | null>(null);

  return (
    <>
      <ul className="koch__rows">
        {rows.map((row) => {
          const card = cardForRow(row);
          return (
            <li key={row.recipeId} className="kochrow">
              <button
                type="button"
                className="kochrow__main"
                onClick={() => setSheet({ card, canCook: row.canCook, missing: row.missing })}
                aria-label={`${row.name} ansehen`}
              >
                <span className="kochrow__art" aria-hidden>
                  <DishArt look={lookForCard(card)} />
                </span>
                <span className="kochrow__text">
                  <strong className="kochrow__name">{row.name}</strong>
                  <span className="kochrow__meta">
                    {row.category}
                    {row.timeMinutes !== null ? ` · ${row.timeMinutes} Min.` : ""}
                  </span>
                </span>
              </button>

              {row.canCook ? (
                <span className="kochrow__mark is-kann">
                  <Icon name="check" size={16} /> Kann ich kochen
                </span>
              ) : (
                <SekundaerKnopf
                  type="button"
                  className="kochrow__mark is-fehlt"
                  onClick={() => setMissingRow(row)}
                >
                  <Icon name="warn" size={16} /> Fehlt was · {row.missing.length}
                </SekundaerKnopf>
              )}
            </li>
          );
        })}
      </ul>

      {sheet ? (
        <DishSheet
          card={sheet.card}
          availability={{ canCook: sheet.canCook, missing: sheet.missing }}
          plain
          onClose={() => setSheet(null)}
        />
      ) : null}

      {missingRow ? (
        <MissingSheet
          recipeId={missingRow.recipeId}
          name={missingRow.name}
          missing={missingRow.missing}
          onClose={() => setMissingRow(null)}
        />
      ) : null}
    </>
  );
}
