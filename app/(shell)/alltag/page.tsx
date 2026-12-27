import { redirect } from "next/navigation";

export const metadata = { title: "Alltag · HausBoard" };

/** Alter Pfad des Bereichs Alltag: führt auf die Wochenansicht. */
export default function AlltagRedirectPage(): never {
  redirect("/woche");
}
