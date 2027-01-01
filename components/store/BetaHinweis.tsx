import { t } from "@/lib/i18n/sprache";
import type { Sprache } from "@/lib/i18n/texte";
import "./store.css";

/** W6 P12: Ruhiger Beta-Hinweis, eine Zeile, ohne Emojis. */
export default function BetaHinweis({ sprache = "de" }: { sprache?: Sprache }) {
  return (
    <p className="store__beta" data-beta-hinweis role="note">
      {t(sprache, "beta.text")}
    </p>
  );
}
