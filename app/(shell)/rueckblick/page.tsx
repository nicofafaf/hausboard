import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der alte Rückblick-Newsletter führt in den Verlauf. */
export default function RueckblickRedirectPage(): never {
  redirect("/verlauf");
}
