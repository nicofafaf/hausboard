"use client";

import { useEffect, useState } from "react";

interface Matrix {
  size: number;
  modules: number[];
}

/**
 * QR zur Beitrittsadresse. Die Matrix kommt vom eigenen `/api/qr` und wird hier
 * als SVG gezeichnet; kein Bilddienst, kein externes Widget.
 */
export default function JoinQr({
  code,
  size = 150,
  label = true,
  className = "",
}: {
  /** Ohne Code zeigt der QR nur die Beitrittsseite. */
  code?: string;
  size?: number;
  label?: boolean;
  className?: string;
}) {
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setMatrix(null);
    setFailed(false);
    const joinUrl = code
      ? `${window.location.origin}/spiele/beitreten?code=${encodeURIComponent(code)}`
      : `${window.location.origin}/spiele/beitreten`;
    fetch(`/api/qr?format=json&text=${encodeURIComponent(joinUrl)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("QR"))))
      .then((data: Matrix) => {
        if (active) setMatrix(data);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [code]);

  if (failed) {
    return (
      <p className={`join-qr__fallback ${className}`.trim()}>
        QR nicht verfügbar. {code ? <>Code <strong>{code}</strong> eingeben.</> : "Beitrittsseite öffnen."}
      </p>
    );
  }

  if (!matrix) {
    return (
      <div
        className={`join-qr join-qr--loading ${className}`.trim()}
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }

  const quiet = 4;
  const view = matrix.size + quiet * 2;
  let path = "";
  for (let y = 0; y < matrix.size; y += 1) {
    for (let x = 0; x < matrix.size; x += 1) {
      if (matrix.modules[y * matrix.size + x]) {
        path += `M${x + quiet} ${y + quiet}h1v1h-1z`;
      }
    }
  }

  return (
    <div className={`join-qr ${className}`.trim()} style={{ width: size }}>
      <svg
        viewBox={`0 0 ${view} ${view}`}
        role="img"
        aria-label={code ? `QR-Code zum Beitritt in Raum ${code}` : "QR-Code zur Beitrittsseite"}
        shapeRendering="crispEdges"
      >
        <rect width={view} height={view} fill="#f2efe9" />
        <path d={path} fill="#0b0d10" />
      </svg>
      {label ? (
        <span>
          {code ? <>Scannen oder Code <strong>{code}</strong> eingeben</> : "Scannen und Code eingeben"}
        </span>
      ) : null}
    </div>
  );
}
