import { redirect } from "next/navigation";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import BigPicture from "@/components/start/BigPicture";
import { getViewer } from "@/lib/auth";
import { loginMessageForError } from "@/lib/login/messages";

export const dynamic = "force-dynamic";

/**
 * Start „/“ als Big-Picture-Bühne (Runde 61): oben die fünf Bereiche, darunter
 * zwei Kartenreihen mit den 14 Kartenmotiven, im Hintergrund die Kunst der
 * aktiven Karte, unten die Fußzeile. Auftakt ist das Standbild des Hauses
 * (Keyart `start`); 3D lädt diese Seite nicht, damit die Kartenreihen sofort
 * stehen. Die Bausteine liegen in components/buehne (seit Runde 62).
 */
export default async function TodayStartPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) {
    const params = await searchParams;
    return <Welcome message={loginMessageForError(params.fehler)} />;
  }
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  return <BigPicture />;
}
