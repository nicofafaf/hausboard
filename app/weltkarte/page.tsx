import WorldDiorama from "@/components/world/WorldDiorama";

export const dynamic = "force-dynamic";

export const metadata = { title: "Weltkarte · HausBoard" };

export default async function WeltkartePage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const params = await searchParams;
  return <WorldDiorama view={params.view === "handy" ? "phone" : "tv"} />;
}
