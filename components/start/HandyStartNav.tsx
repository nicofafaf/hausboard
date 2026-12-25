"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

/** Untere Leiste am Handy: Zurück (Daumen) und Start. Beide Ziele ab 44 px. */
export default function HandyStartNav() {
  const router = useRouter();
  const back = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <nav className="hstart__nav" aria-label="Seitenwechsel">
      <button type="button" className="hstart__navbtn hstart__navbtn--back" onClick={back}>
        Zurück
      </button>
      <Link href="/" className="hstart__navbtn hstart__navbtn--start">
        Start
      </Link>
    </nav>
  );
}
