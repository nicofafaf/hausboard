import Link from "next/link";
import { ROLE_LABEL, type FamilyViewer } from "@/lib/access";

/**
 * Der sichtbare Weg zu den Familien-Codes. Nur Admins sehen ihn; für alle
 * anderen ist der Eintrag nicht vorhanden, nicht nur ausgegraut.
 */
export default function FamilyCodesPanel({ role }: { role: FamilyViewer["role"] }) {
  if (role !== "ADMIN") return null;

  return (
    <section className="panel" id="familien-codes">
      <h2 className="panel__title">Familien-Codes ändern</h2>
      <p className="panel__meta">
        Rollen: <strong>{ROLE_LABEL.ADMIN}</strong> richtet ein,{" "}
        <strong>{ROLE_LABEL.FAMILY}</strong> spielt mit. Codes werden nur ersetzt, nie angezeigt.
      </p>
      <p className="panel__hint">
        Ein neuer Code macht den alten sofort ungültig und meldet alle Geräte dieser Person ab.
      </p>
      <Link className="btn" href="/verwaltung#familien-codes">
        Einrichten öffnen
      </Link>
    </section>
  );
}
