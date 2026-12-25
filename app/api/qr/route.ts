import QRCode from "qrcode";

export const dynamic = "force-dynamic";

/** Kleiner QR-Dienst für den TV-Lobbybeitritt; nur Text, keine Datenhaltung. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const text = url.searchParams.get("text")?.trim() ?? "";
  if (!text || text.length > 500) {
    return new Response("Ungültiger QR-Inhalt", { status: 400 });
  }
  if (url.searchParams.get("format") === "json") {
    const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
    return Response.json(
      {
        size: qr.modules.size,
        modules: Array.from(qr.modules.data, (value) => (value ? 1 : 0)),
      },
      { headers: { "Cache-Control": "public, max-age=3600" } },
    );
  }
  // Farben der HausBoard-Palette: dunkles Zeichen #0b0d10 auf warmem Licht.
  const svg = await QRCode.toString(text, {
    type: "svg",
    margin: 1,
    width: 440,
    errorCorrectionLevel: "M",
    color: { dark: "#0b0d10ff", light: "#f2efe9ff" },
  });
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
