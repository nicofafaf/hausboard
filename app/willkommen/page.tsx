import { redirect } from "next/navigation";
import OnboardingFlow from "@/components/auth/OnboardingFlow";
import { getViewer } from "@/lib/auth";
import { parseAvatarSeed } from "@/lib/avatar";
import { prisma } from "@/lib/db";
import "./willkommen.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Willkommen · HausBoard" };

/** Profil beim ersten Mal: eine Seite, drei Schritte – Name, Gesicht, Farbe. */
export default async function WillkommenPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind !== "family") redirect("/");

  const person = await prisma.person.findUnique({
    where: { id: viewer.personId },
    select: { name: true, avatarSeed: true, profileDoneAt: true },
  });
  if (!person) redirect("/");
  if (person.profileDoneAt) redirect("/");

  return (
    <main className="onboard">
      <OnboardingFlow
        initialName={person.name}
        initialAvatar={parseAvatarSeed(person.avatarSeed)}
      />
    </main>
  );
}
