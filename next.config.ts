import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Eigenständiger Server für das Docker-Image (node server.js).
  output: "standalone",
  // Prisma liegt als Node-Paket außerhalb des Bundles.
  serverExternalPackages: ["@prisma/client", "web-push"],
  // `web-push` ist ein Node-Paket (crypto/https) und wird auch aus der
  // Instrumentation heraus extern geladen, nicht in den Edge-Bundle gepackt.
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Node-Bausteine der Sicherung nicht in ein Edge-Bundle ziehen.
      const externals = ["web-push", "node:child_process", "node:fs/promises", "node:path"];
      config.externals = Array.isArray(config.externals)
        ? [...config.externals, ...externals]
        : [config.externals, ...externals].filter(Boolean);
    }
    return config;
  },
  // Dev-Server läuft in der Cloud hinter wechselnden Preview-Hostnamen.
  // Runde 57: alte Pfade antworten sofort mit HTTP 307 statt mit Meta-Refresh.
  async redirects() {
    return [
      { source: "/heute", destination: "/", permanent: false },
      { source: "/abend", destination: "/", permanent: false },
      { source: "/sonntag", destination: "/woche", permanent: false },
      { source: "/rueckblick", destination: "/verlauf", permanent: false },
      { source: "/mein-verlauf", destination: "/verlauf", permanent: false },
      { source: "/essen/einkauf", destination: "/einkauf", permanent: false },
      { source: "/packs", destination: "/essen/kisten", permanent: false },
      { source: "/packs/sammlung", destination: "/essen/sammlung", permanent: false },
      { source: "/packs/tv", destination: "/tv/pack", permanent: false },
      { source: "/verwaltung", destination: "/verwalten", permanent: false },
      { source: "/zuruecksetzen", destination: "/einstellungen", permanent: false },
      { source: "/familieparty/spiel", destination: "/familieparty", permanent: false },
      { source: "/familieparty/spiel/tv", destination: "/tv/familieparty", permanent: false },
      { source: "/dev/artbibel", destination: "/dev/styleguide", permanent: false },
    ];
  },
  // Lobby, Verbinden und Activity kommen nie aus einem Cache: sonst zeigt das
  // Handy nach einem Update wieder eine alte Seite.
  async headers() {
    const noStore = [
      { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
      { key: "Pragma", value: "no-cache" },
    ];
    // Bilder ändern sich selten und tragen keine Hashes im Namen: einen Tag
    // frisch halten, danach still im Hintergrund erneuern.
    const bildCache = [
      { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
    ];
    return [
      { source: "/sw.js", headers: noStore },
      { source: "/verbinden", headers: noStore },
      { source: "/activity", headers: noStore },
      { source: "/activity/:path*", headers: noStore },
      { source: "/tv/lobby", headers: noStore },
      { source: "/tv/activity", headers: noStore },
      { source: "/tv/nullstunde", headers: noStore },
      { source: "/nullstunde/:path*", headers: noStore },
      { source: "/api/nullstunde/:path*", headers: noStore },
      { source: "/tv/schwarzmarkt", headers: noStore },
      { source: "/schwarzmarkt/:path*", headers: noStore },
      { source: "/api/schwarzmarkt/:path*", headers: noStore },
      { source: "/api/lobby/:path*", headers: noStore },
      { source: "/api/connect/:path*", headers: noStore },
      { source: "/api/activity/:path*", headers: noStore },
      { source: "/art/:path*", headers: bildCache },
      { source: "/images/:path*", headers: bildCache },
      { source: "/kulissen/:path*", headers: bildCache },
      { source: "/assets/:path*", headers: bildCache },
    ];
  },
  allowedDevOrigins: ["*.agent37.app", "*.style.dev", "*.freebuff.site"],
  experimental: {
    // forbidden() liefert 403 aus Server Actions und Seiten.
    authInterrupts: true,
    serverActions: {
      // Der Preview-Proxy reicht x-forwarded-host als interne Adresse durch;
      // ohne diese Liste lehnt Next Server Actions als fremden Origin ab.
      allowedOrigins: [
        "*.freebuff.site",
        "*.style.dev",
        "*.agent37.app",
        "localhost:3000",
        "127.0.0.1:3000",
      ],
    },
  },
};

export default nextConfig;
