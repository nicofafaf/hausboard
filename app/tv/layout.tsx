import TvColorKeys from "@/components/tv/TvColorKeys";
import TvKeys from "@/components/tv/TvKeys";
import TvPresencePing from "@/components/tv/TvPresencePing";
import "./tv-welle-f.css";
import "./tv-wave-i.css";
import "./tv-hb.css";

/**
 * Gemeinsame Tastensteuerung für alle TV-Ansichten unter /tv; jede Seite
 * meldet leise, dass der Fernseher läuft (für den TV-Status im Haus 3D).
 * Welle F ergänzt die gemeinsame TV-Schicht und die Farbtasten-Leiste.
 */
export default function TvLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TvKeys />
      <TvColorKeys />
      {children}
      <TvPresencePing />
    </>
  );
}
