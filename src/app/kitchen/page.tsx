"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChefHat, Maximize2, Printer, Clock, AlertTriangle, CheckCircle2, Flame, LogOut } from "lucide-react";
import { useApp, useRealtimeEvents } from "@/components/providers";
import { formatTimeIST, safeJsonParse } from "@/lib/utils";

interface KitchenOrder {
  id: string;
  orderNumber: string;
  status: string;
  orderType: string;
  priority: string;
  estimatedPrepMins: number;
  customerNote: string | null;
  createdAt: string;
  user: { name: string };
  items: { id: string; itemName: string; variationName: string | null; quantity: number; addonsJson: string; spiceLevel: string | null; instructions: string | null }[];
  printJobs: { id: string; kotNumber: string; status: string }[];
}

export default function KitchenPage() {
  const router = useRouter();
  const { user, authLoading, logout, toast } = useApp();
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [nowTick, setNowTick] = useState(Date.now());
  const [kotPreview, setKotPreview] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/kitchen/orders", { cache: "no-store" });
    if (res.ok) setOrders((await res.json()).orders || []);
  }, []);

  useEffect(() => {
    if (!authLoading && user && ["SUPER_ADMIN", "KITCHEN_STAFF"].includes(user.roleName)) load();
  }, [authLoading, user, load]);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  useRealtimeEvents(
    useCallback(() => {
      if (user) load();
    }, [user, load])
  );

  if (authLoading) return <div className="min-h-screen bg-[#08080a] flex items-center justify-center text-[#a8a298]">Loading Kitchen Display...</div>;
  if (!user || !["SUPER_ADMIN", "KITCHEN_STAFF"].includes(user.roleName)) {
    return (
      <div className="min-h-screen bg-[#08080a] flex items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-white/10 bg-[#141418] p-8">
          <ChefHat className="mx-auto h-10 w-10 text-orange-400 mb-3" />
          <h1 className="font-display text-2xl font-bold">Kitchen Access Only</h1>
          <Link href="/kitchen/login" className="mt-5 inline-block rounded-full bg-[#e06120] px-7 py-3 text-sm font-bold text-white">Kitchen Staff Login</Link>
        </div>
      </div>
    );
  }

  const updateStatus = async (id: string, status: "PREPARING_FOOD" | "FOOD_READY") => {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(status === "PREPARING_FOOD" ? "Moved to Preparing" : "Marked Food Ready!", "success");
      load();
    }
  };

  const reprintKot = async (orderId: string) => {
    const res = await fetch("/api/print-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REPRINT", orderId }),
    });
    const d = await res.json();
    if (res.ok) {
      setKotPreview(d.printJob?.payloadText || null);
      toast("Simulated KOT Reprinted", "info");
      load();
    }
  };

  const cols: { key: string; title: string; color: string; list: KitchenOrder[] }[] = [
    { key: "ORDER_CONFIRMED", title: "Incoming Queue", color: "border-sky-500/40 text-sky-300", list: orders.filter((o) => o.status === "ORDER_CONFIRMED") },
    { key: "PREPARING_FOOD", title: "Preparing Now", color: "border-orange-500/40 text-orange-300", list: orders.filter((o) => o.status === "PREPARING_FOOD") },
    { key: "FOOD_READY", title: "Food Ready / Pickup", color: "border-lime-500/40 text-lime-300", list: orders.filter((o) => o.status === "FOOD_READY") },
  ];

  return (
    <div className="min-h-screen bg-[#08080a] text-[#f7f3eb] flex flex-col">
      <header className="flex h-16 items-center justify-between border-b border-white/10 bg-[#101014] px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e06120]"><Flame className="h-5 w-5 text-white" /></div>
          <div>
            <h1 className="font-display text-lg font-bold leading-none">Caption Cook KDS</h1>
            <p className="text-[10px] uppercase tracking-widest text-orange-400">Live Kitchen Display • Simulated KOT</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => document.documentElement.requestFullscreen?.()} className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-1.5 text-xs hover:border-[#c9a255]">
            <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
          </button>
          <button onClick={async () => { await logout(); router.push("/kitchen/login"); }} className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-1.5 text-xs text-[#a8a298]">
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </header>

      <div className="flex-1 grid gap-5 p-4 lg:grid-cols-3">
        {cols.map((col) => (
          <section key={col.key} className="flex flex-col rounded-2xl border border-white/8 bg-[#101014]">
            <div className={`flex items-center justify-between border-b px-4 py-3 font-bold text-sm ${col.color}`}>
              <span>{col.title}</span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs">{col.list.length}</span>
            </div>
            <div className="p-3 space-y-3 overflow-y-auto max-h-[82vh]">
              {col.list.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#787268]">No tickets in this lane</div>
              ) : (
                col.list.map((o) => {
                  const elapsedMins = Math.floor((nowTick - new Date(o.createdAt).getTime()) / 60000);
                  const delayed = elapsedMins >= o.estimatedPrepMins;
                  return (
                    <div key={o.id} className={`rounded-2xl border p-4 space-y-3 ${delayed ? "border-rose-500/60 bg-rose-950/20" : "border-white/10 bg-[#17171d]"}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-lg font-bold flex items-center gap-2">
                            {o.orderNumber}
                            {o.priority !== "NORMAL" && (
                              <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">{o.priority}</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#a8a298]">{o.orderType} • {formatTimeIST(o.createdAt)}</div>
                        </div>
                        <div className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${delayed ? "bg-rose-500/20 text-rose-300" : "bg-white/10 text-[#e3c278]"}`}>
                          {delayed ? <AlertTriangle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {elapsedMins}m / {o.estimatedPrepMins}m
                        </div>
                      </div>

                      <div className="space-y-1.5 border-y border-white/8 py-2.5 text-xs">
                        {o.items.map((item) => {
                          const addons = safeJsonParse<{ name: string }[]>(item.addonsJson, []);
                          return (
                            <div key={item.id}>
                              <div className="font-bold text-[#f7f3eb]">
                                <span className="text-[#e06120] mr-1.5">{item.quantity}×</span>
                                {item.itemName}{item.variationName ? ` (${item.variationName})` : ""}
                              </div>
                              {item.spiceLevel && <div className="pl-5 text-[10px] text-amber-300">Spice: {item.spiceLevel}</div>}
                              {addons.length > 0 && <div className="pl-5 text-[10px] text-[#c9a255]">+ {addons.map((a) => a.name).join(", ")}</div>}
                              {item.instructions && <div className="pl-5 text-[10px] italic text-rose-300">Note: {item.instructions}</div>}
                            </div>
                          );
                        })}
                        {o.customerNote && <div className="pt-1 text-[11px] font-semibold text-amber-200">Order Note: {o.customerNote}</div>}
                      </div>

                      <div className="flex gap-2">
                        {o.status === "ORDER_CONFIRMED" && (
                          <button onClick={() => updateStatus(o.id, "PREPARING_FOOD")} className="flex-1 rounded-xl bg-orange-600 py-2 text-xs font-bold text-white hover:bg-orange-500">
                            Mark Preparing
                          </button>
                        )}
                        {o.status === "PREPARING_FOOD" && (
                          <button onClick={() => updateStatus(o.id, "FOOD_READY")} className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-lime-600 py-2 text-xs font-bold text-white hover:bg-lime-500">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Food Ready
                          </button>
                        )}
                        <button onClick={() => reprintKot(o.id)} className="inline-flex items-center gap-1 rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold hover:border-[#c9a255]" title="Reprint KOT">
                          <Printer className="h-3.5 w-3.5" /> KOT
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        ))}
      </div>

      {kotPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-w-sm w-full space-y-3">
            <pre className="rounded-xl bg-[#f7f3eb] p-5 font-mono text-[11px] text-[#18181b] whitespace-pre-wrap">{kotPreview}</pre>
            <button onClick={() => setKotPreview(null)} className="w-full rounded-xl bg-[#e06120] py-2.5 text-sm font-bold text-white">Close Preview</button>
          </div>
        </div>
      )}
    </div>
  );
}
