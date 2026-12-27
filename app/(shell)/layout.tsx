import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import TvLiveBanner from "@/components/tv/TvLiveBanner";

/** Gemeinsamer Rahmen der Konsole-Bereiche: eine Fläche, keine Tab-Leiste. */
export default async function ShellLayout({ children }: { children: ReactNode }) {
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv");
  // Gäste ohne Familiencode sehen keine Haushalt- oder Admin-Seiten.
  if (viewer?.kind === "guest" && !viewer.hasGuestCode) redirect("/verbinden");
  return (
    <div className="areashell">
      <TvLiveBanner />
      {children}
    </div>
  );
}
