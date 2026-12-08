"use client";

import { useEffect, useState } from "react";

/** QR zum Beitritt; wird erst im Browser gebaut, weil der Origin serverseitig fehlt. */
export default function PinJoinQr({ code }: { code: string }) {
  const [joinUrl, setJoinUrl] = useState("");

  useEffect(() => {
    setJoinUrl(`${window.location.origin}/spiele/woliegtwas/${code}`);
  }, [code]);

  if (!joinUrl) return null;

  return (
    <div className="game-tv__qr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/qr?text=${encodeURIComponent(joinUrl)}`}
        alt={`QR-Code zum Beitritt in Raum ${code}`}
        width={180}
        height={180}
      />
      <span>Scannen oder Code {code} eingeben</span>
    </div>
  );
}
