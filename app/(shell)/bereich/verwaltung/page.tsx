import { redirect } from "next/navigation";

export const metadata = { title: "Einrichten · HausBoard" };

/** Alter Bereichsname: führt auf die Bühne des Einrichtens. */
export default function AdminAreaRedirectPage(): never {
  redirect("/verwaltung");
}
