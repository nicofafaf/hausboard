import { redirect } from "next/navigation";

export const metadata = { title: "Einrichten · HausBoard" };

/** Alter Bereichsname: führt auf die lebende Einrichten-Seite. */
export default function PflegenAreaRedirectPage(): never {
  redirect("/verwaltung");
}
