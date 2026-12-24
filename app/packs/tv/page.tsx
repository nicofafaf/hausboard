import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Die alte Pack-TV-Bühne führt auf den TV-Pack-Pfad. */
export default function PacksTvRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}): never {
  void searchParams;
  redirect("/tv/pack");
}
