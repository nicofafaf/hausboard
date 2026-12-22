import TvKeys from "@/components/tv/TvKeys";

/** Gemeinsame Tastensteuerung für alle TV-Ansichten unter /tv. */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TvKeys />
      {children}
    </>
  );
}
