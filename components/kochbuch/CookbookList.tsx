"use client";

import { useEffect, useState } from "react";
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
export default function CookbookList({ rows, testDialog }: { rows: CookbookRow[]; testDialog?: string }) {
  const [sheet, setSheet] = useState<{
    card: PackCardView;
    canCook: boolean;
    missing: string[];
  } | null>(null);
  const [missingRow, setMissingRow] = useState<CookbookRow | null>(null);
  const [testBereit, setTestBereit] = useState(false);

  // W9 P3: Testauslöser. Öffnet das Gericht-Blatt oder „Fehlt was“ mit der ersten echten Zeile.
  useEffect(() => {
    if (!testDialog || testBereit || rows.length === 0) return;
    setTestBereit(true);
    if (testDialog === "dish") {
      const row = rows[0];
      setSheet({ card: cardForRow(row), canCook: row.canCook, missing: row.missing });
    } else if (testDialog === "missing") {
      const row = rows.find((r) => !r.canCook && r.missing.length > 0) ?? rows.find((r) => r.missing.length > 0);
      if (row) setMissingRow(row);
    }
  }, [testDialog, testBereit, rows]);

  return (
    <>
      <ul className="koch__rows" data-test-dialog={testDialog ?? undefined}>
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
