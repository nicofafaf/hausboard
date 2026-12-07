import { pokerView } from "@/lib/cards/poker";
import { getPoker, subscribePoker } from "@/lib/cards/pokerRuntime";

export const dynamic = "force-dynamic";

/** Live-Takt am TV: jede Änderung geht sofort raus, sonst Heartbeat. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const encoder = new TextEncoder();
  let unsubscribe = () => {};
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        const table = getPoker(code);
        if (!table) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(pokerView(table))}\n\n`));
      };

      send();
      unsubscribe = subscribePoker(code, send);
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          // Stream ist zu, cancel räumt auf.
        }
      }, 25_000);
    },
    cancel() {
      unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    },
  });
}
