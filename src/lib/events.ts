import { EventEmitter } from "node:events";

export type RealtimeEventType =
  | "order:created"
  | "order:updated"
  | "kitchen:updated"
  | "delivery:updated"
  | "print:updated"
  | "notification:created"
  | "menu:updated"
  | "settings:updated";

export interface RealtimePayload {
  type: RealtimeEventType;
  timestamp: string;
  orderId?: string;
  orderNumber?: string;
  status?: string;
  data?: Record<string, unknown>;
}

const globalForEvents = globalThis as unknown as {
  __ccEventBus?: EventEmitter;
};

export const eventBus: EventEmitter =
  globalForEvents.__ccEventBus ?? new EventEmitter();

eventBus.setMaxListeners(200);

if (!globalForEvents.__ccEventBus) {
  globalForEvents.__ccEventBus = eventBus;
}

export function emitRealtimeEvent(
  type: RealtimeEventType,
  payload: Omit<RealtimePayload, "type" | "timestamp"> = {}
) {
  const full: RealtimePayload = {
    type,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  eventBus.emit("cc-event", full);
}
