import { redirect } from "next/navigation";

export const metadata = { title: "Einstellungen · HausBoard" };

/** Alter Bereichsname: führt auf die Einstellungen der Bühne. */
export default function SettingsAreaRedirectPage(): never {
  redirect("/einstellungen");
}
