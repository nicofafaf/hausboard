import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * Alter Activity-Einstieg am TV: führt auf die eine Lobby. Der TV öffnet dort
 * die Activity-Lobby mit Code und QR; eine neue Lobby bringt einen neuen Code.
 */
export default function TvActivityPage(): never {
  redirect("/tv/lobby?kind=activity");
}
