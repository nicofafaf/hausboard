import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Einrichten hat nur noch einen Pfad. */
export default function VerwaltungRedirectPage(): never {
  redirect("/verwalten");
}
