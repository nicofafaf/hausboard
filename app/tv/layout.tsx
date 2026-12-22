import TvKeys from "@/components/tv/TvKeys";
import TvPresencePing from "@/components/tv/TvPresencePing";

/**
 * Gemeinsame Tastensteuerung für alle TV-Ansichten unter /tv; jede Seite
 * meldet leise, dass der Fernseher läuft (für den TV-Status im Haus 3D).
 */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TvKeys />
      {children}
      <TvPresencePing />
    </>
  );
}
