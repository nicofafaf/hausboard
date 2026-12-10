import { redirect } from "next/navigation";

export const metadata = { title: "Haus · HausBoard" };

/** Alter Konsolen-Aufbau: führt auf die Bühne des Hauses. */
export default function HouseholdRedirectPage(): never {
  redirect("/haus");
}
