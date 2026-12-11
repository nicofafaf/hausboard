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
