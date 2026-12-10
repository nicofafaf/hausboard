import { redirect } from "next/navigation";

export const metadata = { title: "Müll · HausBoard" };

/** Alter Bereichsname: führt auf die Bühne des Müllplans. */
export default function WasteAreaRedirectPage(): never {
  redirect("/muell");
}
