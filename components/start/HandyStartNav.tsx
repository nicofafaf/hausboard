"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { t } from "@/lib/i18n/sprache";
import { useSprache } from "@/components/i18n/useSprache";

/** Untere Leiste am Handy: Zurück (Daumen) und Start. Beide Ziele ab 44 px. */
export default function HandyStartNav({ sprache: fest }: { sprache?: "de" | "en" } = {}) {
  const router = useRouter();
  const sprache = useSprache(fest);
  const back = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <nav className="hstart__nav" aria-label={t(sprache, "nav.pager")}>
      <button type="button" className="hstart__navbtn hstart__navbtn--back" onClick={back}>
        {t(sprache, "nav.zurueck")}
      </button>
      <Link href="/" className="hstart__navbtn hstart__navbtn--start">
        Start
      </Link>
    </nav>
  );
}
