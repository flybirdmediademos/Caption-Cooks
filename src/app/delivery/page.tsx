"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Truck, Zap, IndianRupee, Scale, Bike, CheckCircle2, LogOut, AlertTriangle } from "lucide-react";
import { useApp, useRealtimeEvents } from "@/components/providers";
import { formatINR } from "@/lib/utils";

interface DashData {
  awaitingOrders: {
    id: string; orderNumber: string; status: string; deliveryAreaName: string | null; grandTotal: number;
    user: { name: string };
    deliveryQuotations: { id: string; partnerId: string; estimatedCost: number; pickupMins: number; deliveryMins: number; isAvailable: boolean; partner: { name: string } }[];
  }[];
  activeBookings: {
    id: string; status: string; quotedCost: number; selectionMode: string; riderName: string | null; vehicleNumber: string | null; progressPct: number;
    partner: { name: string };
    order: { id: string; orderNumber: string; deliveryAreaName: string | null; user: { name: string } };
  }[];
  completedBookings: { id: string; quotedCost: number; partner: { name: string }; order: { orderNumber: string; deliveryAreaName: string | null } }[];
  failedBookings: { id: string; failureReason: string | null; partner: { name: string }; order: { orderNumber: string } }[];
  partners: { id: string; name: string; baseCost: number; costPerKm: number; avgPickupMins: number; isEnabled: boolean; healthStatus: string; stats: { total: number; delivered: number; avgCost: number } }[];
}

export default function DeliveryPage() {
  const router = useRouter();
  const { user, authLoading, logout, toast } = useApp();
  const [data, setData] = useState<DashData | null>(null);
  const [mode, setMode] = useState<"BALANCED" | "LOWEST_COST" | "FASTEST">("BALANCED");

  const load = useCallback(async () => {
    const res = await fetch("/api/delivery/dashboard", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => {
    if (!authLoading && user && ["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) load();
  }, [authLoading, user, load]);

  useRealtimeEvents(
    useCallback(() => {
      if (user) load();
    }, [user, load])
  );

  if (authLoading) return <div className="min-h-screen bg-[#09090b] flex items-center justify-center text-[#a8a298]">Loading Delivery Hub...</div>;
  if (!user || !["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-white/10 bg-[#141418] p-8">
          <Truck className="mx-auto h-10 w-10 text-sky-400 mb-3" />
          <h1 className="font-display text-2xl font-bold">Delivery Manager Access</h1>
          <Link href="/delivery/login" className="mt-5 inline-block rounded-full bg-[#e06120] px-7 py-3 text-sm font-bold text-white">Delivery Login</Link>
        </div>
      </div>
    );
  }

  const fetchQuotes = async (orderId: string) => {
    const res = await fetch("/api/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "QUOTE", orderId }),
    });
    if (res.ok) { toast("Quotations refreshed from 3 simulated partners", "info"); load(); }
  };

  const assignPartner = async (orderId: string, chosenMode: string, manualPartnerId?: string) => {
    const res = await fetch("/api/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, mode: chosenMode, manualPartnerId }),
    });
    const d = await res.json();
    if (res.ok) {
      toast(`Assigned ${d.booking?.partner?.name} (${chosenMode})`, "success");
      load();
    } else toast(d.error || "Assignment failed", "error");
  };

  const advanceRider = async (bookingId: string, status: string) => {
    const res = await fetch("/api/delivery/assign", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, status }),
    });
    if (res.ok) { toast(`Delivery status updated to ${status.replaceAll("_", " ")}`, "success"); load(); }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f7f3eb]">
      <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#0e0e12] px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-600"><Truck className="h-5 w-5 text-white" /></div>
          <div>
            <h1 className="font-display text-lg font-bold leading-none">Caption Cook Delivery Hub</h1>
            <p className="text-[10px] uppercase tracking-widest text-amber-300">Simulated Aggregator & Auto Partner Selection</p>
          </div>
        </div>
        <button onClick={async () => { await logout(); router.push("/delivery/login"); }} className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs text-[#a8a298]">
          <LogOut className="h-3.5 w-3.5" /> Logout
        </button>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 text-xs">
          <div className="flex items-center gap-2 text-amber-300 font-semibold">
            <AlertTriangle className="h-4 w-4" /> Simulated Delivery Mode: Quotations & rider GPS updates are simulated across 3 local demo adapters.
          </div>
          <div className="flex gap-1.5">
            {([
              ["LOWEST_COST", "Lowest Cost", IndianRupee],
              ["FASTEST", "Fastest", Zap],
              ["BALANCED", "Balanced", Scale],
            ] as const).map(([k, label, Icon]) => (
              <button key={k} onClick={() => setMode(k)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold ${mode === k ? "bg-[#e06120] text-white" : "bg-white/5 text-[#d5cfc4]"}`}>
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* Partner Performance */}
        <section className="grid gap-4 md:grid-cols-3">
          {data?.partners.map((p) => (
            <div key={p.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <strong className="text-sm text-[#f7f3eb]">{p.name}</strong>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${p.isEnabled && p.healthStatus === "OK" ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
                  {p.isEnabled ? p.healthStatus : "OFF"}
                </span>
              </div>
              <div className="text-[#a8a298]">Base ₹{p.baseCost} + ₹{p.costPerKm}/km • Pickup {p.avgPickupMins}m</div>
              <div className="text-[#e3c278] font-semibold">Trips: {p.stats.total} • Delivered: {p.stats.delivered} • Avg: {formatINR(p.stats.avgCost)}</div>
            </div>
          ))}
        </section>

        {/* Awaiting Assignment */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Orders Awaiting Delivery Assignment ({data?.awaitingOrders.length || 0})</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {data?.awaitingOrders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div><strong className="font-display text-lg text-[#f7f3eb]">{o.orderNumber}</strong> <span className="text-[#a8a298] ml-2">{o.deliveryAreaName || "Warangal"}</span></div>
                  <span className="font-bold text-[#e3c278]">{formatINR(o.grandTotal)}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => fetchQuotes(o.id)} className="rounded-lg border border-white/15 px-3 py-1.5 font-semibold hover:border-[#c9a255]">Compare Quotes</button>
                  <button onClick={() => assignPartner(o.id, mode)} className="rounded-lg bg-[#e06120] px-3.5 py-1.5 font-bold text-white">Auto-Assign ({mode.replace("_", " ")})</button>
                </div>
                {o.deliveryQuotations.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/8 pt-3">
                    {o.deliveryQuotations.map((q) => (
                      <div key={q.id} className="flex items-center justify-between rounded-lg bg-[#0d0d11] px-3 py-2">
                        <span><strong>{q.partner.name}</strong> • ₹{q.estimatedCost} • {q.deliveryMins} mins</span>
                        <button disabled={!q.isAvailable} onClick={() => assignPartner(o.id, "MANUAL", q.partnerId)} className="text-[#e3c278] font-bold hover:underline disabled:opacity-40">
                          {q.isAvailable ? "Pick" : "Offline"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Active Deliveries */}
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Active Deliveries ({data?.activeBookings.length || 0})</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {data?.activeBookings.map((b) => (
              <div key={b.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <strong className="font-display text-lg text-[#f7f3eb]">{b.order.orderNumber}</strong>
                    <span className="ml-2 text-[#c9a255]">{b.partner.name}</span>
                  </div>
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 font-bold text-sky-300">{b.status.replaceAll("_", " ")}</span>
                </div>
                <div className="flex items-center gap-2 text-[#a8a298]">
                  <Bike className="h-4 w-4 text-[#e06120]" /> {b.riderName} ({b.vehicleNumber}) • {formatINR(b.quotedCost)} • {b.selectionMode}
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#e06120] to-[#e3c278]" style={{ width: `${b.progressPct}%` }} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => advanceRider(b.id, "PICKED_UP")} className="rounded-lg border border-white/15 px-3 py-1.5 font-semibold">Picked Up</button>
                  <button onClick={() => advanceRider(b.id, "OUT_FOR_DELIVERY")} className="rounded-lg bg-cyan-600 px-3 py-1.5 font-bold text-white">Out for Delivery</button>
                  <button onClick={() => advanceRider(b.id, "DELIVERED")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"><CheckCircle2 className="h-3.5 w-3.5" /> Delivered</button>
                  <Link href={`/track/${b.order.orderNumber}`} className="rounded-lg border border-[#c9a255]/40 px-3 py-1.5 text-[#e3c278]">Live Map</Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
