import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der Sonntagspfad führt auf die Woche. */
export default function SonntagRedirectPage(): never {
  redirect("/woche");
}
