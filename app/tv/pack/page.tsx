import { redirect } from "next/navigation";

export default async function OldTvPackPage({
  searchParams,
}: {
  searchParams: Promise<{ zustand?: string }>;
}) {
  const { zustand } = await searchParams;
  redirect(zustand ? `/tv/essen?zustand=${encodeURIComponent(zustand)}` : "/tv/essen");
}
