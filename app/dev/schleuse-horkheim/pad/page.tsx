import { notFound } from "next/navigation";
import SchleusePad from "@/components/familieparty/schleuse/SchleusePad";
import { viewRoom } from "@/lib/games/runtime";

export const dynamic = "force-dynamic";

/** Nur für den Beleg am Handy: zeigt die echte Handysicht eines Raums. */
export default async function SchleusePadDevPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; player?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { code, player } = await searchParams;
  if (!code || !player) notFound();
  const room = viewRoom(code, "play", player);
  const task = room && room.familieparty?.minigame?.phone;
  if (!room || !task) {
    return <main style={{ padding: 24, color: "#f2efe9", background: "#0b0d10", minHeight: "100dvh" }}>Kein Handybild.</main>;
  }
  return <SchleusePad task={task} code={code} />;
}
