import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Runde 57: Die TV-Bühne liegt jetzt unter /tv/familieparty. */
export default async function FamiliePartySpielTvRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; debug?: string }>;
}): Promise<never> {
  const params = await searchParams;
  const query = new URLSearchParams();
  if (params.code) query.set("code", params.code);
  if (params.debug) query.set("debug", params.debug);
  const suffix = query.toString();
  redirect(suffix ? `/tv/familieparty?${suffix}` : "/tv/familieparty");
}
