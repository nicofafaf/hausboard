import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Der Haushalt liegt als Konsolen-Seite unter `/haushalt` – kein 404. */
export default function HouseholdAreaRedirect() {
  permanentRedirect("/haushalt");
}
