import { redirect } from "next/navigation";

export const metadata = { title: "Woche · HausBoard" };

/** Alter Bereichsname: führt auf die Bühne der Woche. */
export default function WeekAreaRedirectPage(): never {
  redirect("/woche");
}
