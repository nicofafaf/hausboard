import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der eigene Verlauf ist ein Filter im Verlauf. */
export default function MeinVerlaufRedirectPage(): never {
  redirect("/verlauf");
}
