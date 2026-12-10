import { redirect } from "next/navigation";

export const metadata = { title: "Einrichten · HausBoard" };

/** Alter Name aus der Navigation: führt auf die lebende Einrichten-Seite. */
export default function PflegenRedirectPage(): never {
  redirect("/verwaltung");
}
