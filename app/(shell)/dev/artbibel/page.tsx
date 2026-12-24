import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Der alte Artbibel-Pfad führt weiter auf den Styleguide. */
export default function ArtbibelRedirectPage(): never {
  redirect("/dev/styleguide");
}
