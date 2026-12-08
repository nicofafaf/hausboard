import QRCode from "qrcode";

export const dynamic = "force-dynamic";

/** Kleiner QR-Dienst für den TV-Lobbybeitritt; nur Text, keine Datenhaltung. */
export async function GET(request: Request) {
  const text = new URL(request.url).searchParams.get("text")?.trim() ?? "";
  if (!text || text.length > 500) {
    return new Response("Ungültiger QR-Inhalt", { status: 400 });
  }
  const svg = await QRCode.toString(text, {
    type: "svg",
    margin: 1,
    width: 220,
    errorCorrectionLevel: "M",
  });
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
