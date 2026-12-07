import { getTable, subscribeTable } from "@/lib/cards/runtime";
import { tableView } from "@/lib/cards/table";
import { schwimmenView } from "@/lib/cards/schwimmen";
import { getSchwimmen, subscribeSchwimmen } from "@/lib/cards/schwimmenRuntime";

export const dynamic = "force-dynamic";

/** Live-Takt am TV: jede Änderung am Tisch geht sofort raus, sonst Heartbeat. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const encoder = new TextEncoder();
  const schwimmen = getSchwimmen(code) !== null;

  let unsubscribe = () => {};
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = () => {
        if (schwimmen) {
          const table = getSchwimmen(code);
          if (!table) {
            controller.close();
            return;
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(schwimmenView(table))}\n\n`));
          return;
        }
        const table = getTable(code);
        if (!table) {
          controller.close();
          return;
        }
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(tableView(table))}\n\n`));
      };

      send();
      unsubscribe = schwimmen ? subscribeSchwimmen(code, send) : subscribeTable(code, send);
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          // Stream ist zu, Aufräumen übernimmt cancel.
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
