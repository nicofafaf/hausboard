import { redirect } from "next/navigation";

/**
 * Eigene Adresse für die Zustands-Screens Z-01 bis Z-10.
 * Die Screens standen schon auf `/dev/styleguide`; die Route leitet dorthin
 * weiter, damit beide Adressen funktionieren und nicht mehr 404 liefern.
 */
export default function StyleguideZustandPage(): never {
  redirect("/dev/styleguide");
}
