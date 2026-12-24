import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Die alten Packs sind in den Kisten aufgegangen. */
export default function PacksRedirectPage(): never {
  redirect("/essen/kisten");
}
