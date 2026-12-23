import Link from "next/link";
import { logoutAction } from "@/lib/authActions";
import { SekundaerKnopf } from "@/components/ui/hb";
import type { Viewer } from "@/lib/access";

/** Wer angemeldet ist, und Abmelden – auf jeder Ansicht erreichbar. */
export default function AccountMenu({ viewer }: { viewer: Viewer | null }) {
  if (!viewer) return null;

  const guest = viewer.kind === "guest";
  const label = guest ? "Gast" : viewer.name;
  const until = guest
    ? new Date(viewer.expiresAt).toLocaleTimeString("de-DE", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Europe/Berlin",
      })
    : null;

  return (
    <div className="account">
      <span className="account__name">
        {label}
        {until ? <span className="account__meta"> · bis {until}</span> : null}
      </span>
      {!guest ? (
        <Link href="/einstellungen" className="account__link" aria-label="Einstellungen">
          <span className="account__link-long">Einstellungen</span>
          <span className="account__link-short" aria-hidden>
            Konto
          </span>
        </Link>
      ) : null}
      <form action={logoutAction} className="inline">
        <SekundaerKnopf type="submit">
          Abmelden
        </SekundaerKnopf>
      </form>
    </div>
  );
}
