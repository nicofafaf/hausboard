import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Zurücksetzen liegt jetzt in den Einstellungen. */
export default function ZuruecksetzenRedirectPage(): never {
  redirect("/einstellungen");
}
