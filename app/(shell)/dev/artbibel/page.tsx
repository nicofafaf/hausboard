import { redirect } from "next/navigation";

/** Runde 50: Kein Artbibel-Plan im Repo, keine Verweise auf die Route.
 *  Statt einer halben Seite leitet der alte Pfad ruhig zum Styleguide. */
export default function ArtbibelPage(): never {
  redirect("/dev/styleguide");
}
