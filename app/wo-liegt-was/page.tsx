import WoLiegtWas from "@/components/games/wo-liegt-was/WoLiegtWas";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wo liegt was? · HausBoard" };

export default async function WoLiegtWasPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; practice?: string; orte?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "handy" ? "phone" : "tv";
  const practice = params.practice === "1";
  const count = Number(params.orte);
  return (
    <WoLiegtWas
      view={view}
      practice={practice}
      placeCount={Number.isFinite(count) && count > 0 ? count : undefined}
    />
  );
}
