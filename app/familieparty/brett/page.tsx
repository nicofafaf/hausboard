import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "FamilieParty · Brettabend",
};

/**
 * Es gibt genau ein Spiel: den Raum mit Code. Diese Adresse führt dorthin.
 * Das lokale Brett (`game-v2`) ist stillgelegt, die 3D-Ansicht ist nicht mehr
 * über den Spielpfad erreichbar.
 */
export default function FamiliePartyBrettPage(): never {
  redirect("/familieparty");
}
