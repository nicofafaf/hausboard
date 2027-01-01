import type { Metadata } from "next";
import { requireHouseholdPage } from "@/lib/auth";
import VorlagenWaehler from "@/components/vorlagen/VorlagenWaehler";
import VorlagenPakete from "@/components/vorlagen/VorlagenPakete";
import { ladePaketStand } from "@/lib/vorlagen/paketeStore";
import "./vorlagen.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vorlagen · HausBoard" };

/** W2: Vorlagen beim Einrichten – auswählbare Pakete, Belohnungen, Sonntagsrückblick. */
export default async function VorlagenPage() {
  await requireHouseholdPage();
  // W5 P13: fertige Aufgaben-Pakete (Bad, Küche, Müll, Wäsche, Garten).
  const stand = await ladePaketStand();
  return (
    <main className="vorlagen-seite">
      <div className="vorlagen">
        <VorlagenPakete stand={stand} />
      </div>
      <VorlagenWaehler />
    </main>
  );
}
