import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der alte Spielpfad führt auf den FamilieParty-Einstieg. */
export default function FamiliePartySpielRedirectPage(): never {
  redirect("/familieparty");
}
