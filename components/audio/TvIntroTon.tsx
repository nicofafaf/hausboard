"use client";

import { useEffect } from "react";
import { armHausAudio, spieleHausTon } from "@/lib/audio/toene";

/** HausBoard-Intro beim TV-Start: ein leiser, eigener Ton aus lib/audio. */
export default function TvIntroTon() {
  useEffect(() => {
    armHausAudio();
    spieleHausTon("intro");
  }, []);
  return null;
}
