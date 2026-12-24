import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Die Abendansicht liegt jetzt auf der Startseite. */
export default function AbendRedirectPage(): never {
  redirect("/");
}
