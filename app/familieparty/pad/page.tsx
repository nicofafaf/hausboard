import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FamiliePartyPad from "@/components/familieparty/FamiliePartyPad";
import { testDialogAus } from "@/lib/test/dialoge";
import {
  FAMILIEPARTY_TEST_ZUSTAENDE,
  familiepartyTestSicht,
  type FamiliePartyTestZustand,
} from "@/lib/test/familieparty";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "FamilieParty · Handy" };

/**
 * W11 P1: Nur für Prüfläufe (HAUSBOARD_TEST_DIALOGE=1). Zeigt das echte
 * FamiliePartyPad in laufenden und tiefen Zuständen für den Sprachscan.
 * Ohne Prüfflag gibt es die Seite nicht (404).
 */
export default async function FamiliePartyPadTestPage({
  searchParams,
}: {
  searchParams: Promise<{ zustand?: string | string[] | string[][] }>;
}) {
  const params = await searchParams;
  const zustand = testDialogAus(params.zustand, FAMILIEPARTY_TEST_ZUSTAENDE);
  if (!zustand) notFound();
  const sicht = familiepartyTestSicht(zustand as FamiliePartyTestZustand, "play");
  return (
    <main style={{ minHeight: "100vh", background: "#0b0d10" }}>
      <FamiliePartyPad
        room={sicht.room}
        meId={sicht.meId}
        isHost={false}
        code={sicht.code}
        duellPing={false}
      />
    </main>
  );
}
