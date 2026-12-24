import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Die alte Packsammlung führt in die Kochbuch-Sammlung. */
export default function PacksSammlungRedirectPage(): never {
  redirect("/essen/sammlung");
}
