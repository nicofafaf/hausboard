import type { Metadata } from "next";
import { requireHouseholdPage } from "@/lib/auth";
import VorlagenWaehler from "@/components/vorlagen/VorlagenWaehler";
import "./vorlagen.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vorlagen · HausBoard" };

/** W2: Vorlagen beim Einrichten – auswählbare Pakete, Belohnungen, Sonntagsrückblick. */
export default async function VorlagenPage() {
  await requireHouseholdPage();
  return (
    <main className="vorlagen-seite">
      <VorlagenWaehler />
    </main>
  );
}
