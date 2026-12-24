import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der alte Heute-Pfad führt auf die Startseite. */
export default function HeuteRedirectPage(): never {
  redirect("/");
}
