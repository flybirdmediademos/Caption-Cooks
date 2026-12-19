"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Bike, MapPin, Phone, Clock, ShieldAlert } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { useApp, useRealtimeEvents } from "@/components/providers";
import { formatDateTimeIST, formatINR, ORDER_STATUS_COLORS, ORDER_STATUS_FLOW, ORDER_STATUS_LABELS } from "@/lib/utils";

interface TrackOrder {
  id: string;
  orderNumber: string;
  status: string;
  orderType: string;
  estimatedDeliveryMins: number;
  deliveryAreaName: string | null;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  items: { id: string; itemName: string; quantity: number; variationName?: string | null; lineTotal: number }[];
  statusHistory: { id: string; status: string; note: string | null; createdAt: string }[];
  deliveryBooking?: {
    status: string;
    partner: { name: string; isSimulated: boolean };
    riderName: string | null;
    riderPhone: string | null;
    vehicleNumber: string | null;
    progressPct: number;
    isSimulated: boolean;
  } | null;
}

export default function TrackDetailPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { toast } = useApp();
  const [order, setOrder] = useState<TrackOrder | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${orderNumber}`, { cache: "no-store" });
      const data = await res.json();
      setOrder(data.order || null);
    } finally {
      setLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useRealtimeEvents(
    useCallback(
      (evt) => {
        if (!evt.orderNumber || evt.orderNumber === orderNumber) {
          loadOrder();
        }
      },
      [orderNumber, loadOrder]
    )
  );

  const cancelOrder = async () => {
    if (!order) return;
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED", cancelReason: "Cancelled by customer before prep" }),
    });
    const data = await res.json();
    if (res.ok) {
      toast("Order cancelled", "info");
      loadOrder();
    } else {
      toast(data.error || "Cannot cancel order", "error");
    }
  };

  if (loading) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-4xl px-4 py-12"><div className="h-96 rounded-3xl skeleton" /></div>
      </StorefrontShell>
    );
  }

  if (!order) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-bold">Order not found</h1>
          <p className="mt-2 text-sm text-[#a8a298]">Check your order number and try again.</p>
        </div>
      </StorefrontShell>
    );
  }

  const currentIdx = ORDER_STATUS_FLOW.indexOf(order.status as (typeof ORDER_STATUS_FLOW)[number]);
  const pct = order.deliveryBooking?.progressPct ?? (currentIdx >= 0 ? Math.min(100, Math.round(((currentIdx + 1) / ORDER_STATUS_FLOW.length) * 100)) : 0);

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              Live Order Tracking (SSE Synced)
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold">{order.orderNumber}</h1>
            <p className="text-xs text-[#a8a298] flex items-center gap-2 mt-1">
              <Clock className="h-3.5 w-3.5" /> Placed {formatDateTimeIST(order.createdAt)} • Est. {order.estimatedDeliveryMins} mins
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full border px-4 py-1.5 text-xs font-bold ${ORDER_STATUS_COLORS[order.status] || ""}`}>
              {ORDER_STATUS_LABELS[order.status] || order.status}
            </span>
            {["ORDER_PLACED", "ORDER_CONFIRMED"].includes(order.status) && (
              <button onClick={cancelOrder} className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20">
                Cancel
              </button>
            )}
          </div>
        </div>

        {/* Simulated Live Map Visualization */}
        <div className="rounded-3xl border border-[#c9a255]/25 bg-gradient-to-br from-[#161512] to-[#111116] p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#e3c278]">
              <MapPin className="h-4 w-4 text-[#e06120]" /> Warangal Live Route Visualizer
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
              <ShieldAlert className="h-3 w-3" /> Simulated Tracking Preview
            </span>
          </div>

          <div className="relative h-36 rounded-2xl border border-white/8 bg-[#0b0b0e] overflow-hidden flex items-center px-8">
            {/* Background grid */}
            <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "linear-gradient(to right, #c9a255 1px, transparent 1px), linear-gradient(to bottom, #c9a255 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
            <div className="relative w-full h-1.5 rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#e06120] to-[#e3c278] transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
              {/* Rider marker */}
              <div
                className="absolute -top-4 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full bg-[#e06120] text-white shadow-xl shadow-[#e06120]/50 ring-4 ring-[#0b0b0e] transition-all duration-700"
                style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
              >
                <Bike className="h-4 w-4" />
              </div>
              <div className="absolute left-0 top-4 text-[10px] font-semibold text-[#c9a255]">Caption Cook</div>
              <div className="absolute right-0 top-4 text-[10px] font-semibold text-emerald-400">
                {order.deliveryAreaName || "Customer"}
              </div>
            </div>
          </div>

          {order.deliveryBooking && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/8 bg-[#0d0d11] p-4 text-xs">
              <div>
                <div className="text-[#787268]">Delivery Partner</div>
                <div className="font-bold text-[#f7f3eb] text-sm">{order.deliveryBooking.partner.name}</div>
              </div>
              <div>
                <div className="text-[#787268]">Rider</div>
                <div className="font-bold text-[#f7f3eb]">{order.deliveryBooking.riderName} • {order.deliveryBooking.vehicleNumber}</div>
              </div>
              <div className="flex items-center gap-1.5 text-[#e3c278]">
                <Phone className="h-3.5 w-3.5" /> {order.deliveryBooking.riderPhone}
              </div>
            </div>
          )}
        </div>

        {/* Status Timeline + Items */}
        <div className="grid gap-6 md:grid-cols-3">
          <div className="md:col-span-2 rounded-2xl border border-white/8 bg-[#15151a] p-6">
            <h2 className="font-display text-xl font-bold mb-5">Order Progress</h2>
            <div className="space-y-4">
              {ORDER_STATUS_FLOW.map((step, i) => {
                const done = currentIdx >= i && order.status !== "CANCELLED" && order.status !== "REFUNDED";
                const hist = order.statusHistory.find((h) => h.status === step);
                return (
                  <div key={step} className="flex gap-3.5">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full border ${
                          done ? "border-emerald-400 bg-emerald-500/20 text-emerald-400" : "border-white/15 text-[#787268]"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </div>
                      {i < ORDER_STATUS_FLOW.length - 1 && (
                        <div className={`w-px flex-1 min-h-[20px] ${done ? "bg-emerald-500/40" : "bg-white/10"}`} />
                      )}
                    </div>
                    <div className="pb-2">
                      <div className={`text-sm font-bold ${done ? "text-[#f7f3eb]" : "text-[#787268]"}`}>
                        {ORDER_STATUS_LABELS[step]}
                      </div>
                      {hist && (
                        <div className="text-[11px] text-[#a8a298]">
                          {formatDateTimeIST(hist.createdAt)} {hist.note ? `• ${hist.note}` : ""}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/8 bg-[#15151a] p-6 h-fit space-y-3">
            <h2 className="font-display text-xl font-bold">Order Items</h2>
            <div className="space-y-2 text-xs">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2 text-[#d5cfc4]">
                  <span>{item.quantity}× {item.itemName}{item.variationName ? ` (${item.variationName})` : ""}</span>
                  <span>{formatINR(item.lineTotal)}</span>
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 pt-3 flex justify-between font-bold">
              <span>Grand Total</span>
              <span className="text-[#e3c278]">{formatINR(order.grandTotal)}</span>
            </div>
            <div className="text-[11px] text-[#a8a298]">
              Payment: {order.paymentMethod} ({order.paymentStatus})
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
