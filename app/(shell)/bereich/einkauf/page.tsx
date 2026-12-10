import { redirect } from "next/navigation";

export const metadata = { title: "Einkauf · HausBoard" };

/** Alter Bereichsname: führt auf die Bühne des Einkaufs. */
export default function ShoppingAreaRedirectPage(): never {
  redirect("/einkauf");
}
