import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Alter Spiele-Hub: bleibt als dauerhafte Weiterleitung erhalten, damit
 * Lesezeichen nicht brechen. Der einzige Hub ist `/bereich/spiele`.
 */
export default function GamesIndexPage() {
  permanentRedirect("/bereich/spiele");
}
