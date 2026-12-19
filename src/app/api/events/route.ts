import { eventBus, type RealtimePayload } from "@/lib/events";

export const dynamic = "force-dynamic";

export async function GET() {
  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: RealtimePayload) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // stream closed
        }
      };

      const handler = (payload: RealtimePayload) => send(payload);
      eventBus.on("cc-event", handler);

      // Send connected ping
      send({
        type: "order:updated",
        timestamp: new Date().toISOString(),
        data: { connected: true },
      });

      // On Cloudflare Workers isolates, keep-alive ensures clean reconnects without idling out
      const keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(keepAlive);
        }
      }, 20000);

      cleanup = () => {
        clearInterval(keepAlive);
        eventBus.off("cc-event", handler);
      };
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
