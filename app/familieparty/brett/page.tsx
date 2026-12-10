import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "FamilieParty · Brettabend",
};

/**
 * Weiterleitung: `/familieparty/brett` führt zurück auf `/familieparty`.
 * Dort liegt die lebende Lobby; die Partie läuft im Raum mit Code unter
 * `/spiele/familieparty/<code>`. Die frühere lokale Parallelwelt ist entfernt.
 */
export default function FamiliePartyBrettPage(): never {
  redirect("/familieparty");
}
