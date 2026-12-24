import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Einkauf hat nur noch einen Pfad. */
export default function EssenEinkaufRedirectPage(): never {
  redirect("/einkauf");
}
