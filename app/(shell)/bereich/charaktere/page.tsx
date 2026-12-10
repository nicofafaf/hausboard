import { redirect } from "next/navigation";

export const metadata = { title: "Figur · HausBoard" };

/** Alter Bereichsname: führt auf den Figuren-Editor. */
export default function CharactersAreaRedirectPage(): never {
  redirect("/figur");
}
