"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Printer, RefreshCw, AlertTriangle, Plus, Star, Trash2, X } from "lucide-react";
import { useApp } from "@/components/providers";
import { formatDateTimeIST, formatINR, safeJsonParse } from "@/lib/utils";

export function AdminCustomersModule() {
  const [customers, setCustomers] = useState<{ id: string; name: string; email: string; phone: string | null; orderCount: number; totalSpent: number; lastOrderAt: string | null }[]>([]);
  useEffect(() => {
    fetch("/api/admin/customers").then((r) => r.json()).then((d) => setCustomers(d.customers || []));
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl font-bold">Customers ({customers.length})</h2>
      <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#15151a]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/8 bg-[#101014] text-[#a8a298]">
            <tr><th className="p-3.5">Customer</th><th className="p-3.5">Phone</th><th className="p-3.5">Orders</th><th className="p-3.5">Total Spent</th><th className="p-3.5">Last Order</th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="p-3.5"><div className="font-bold text-[#f7f3eb]">{c.name}</div><div className="text-[#787268]">{c.email}</div></td>
                <td className="p-3.5 text-[#d5cfc4]">{c.phone || "—"}</td>
                <td className="p-3.5 font-semibold">{c.orderCount}</td>
                <td className="p-3.5 font-bold text-[#e3c278]">{formatINR(c.totalSpent)}</td>
                <td className="p-3.5 text-[#a8a298]">{formatDateTimeIST(c.lastOrderAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminPaymentsModule() {
  const { toast } = useApp();
  const [payments, setPayments] = useState<{ id: string; orderId: string; method: string; provider: string; status: string; amount: number; createdAt: string; order: { orderNumber: string; user: { name: string } } }[]>([]);
  const [refunds, setRefunds] = useState<{ id: string; amount: number; reason: string; status: string; createdAt: string; order: { orderNumber: string } }[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/payments");
    if (res.ok) {
      const d = await res.json();
      setPayments(d.payments || []);
      setRefunds(d.refunds || []);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const issueRefund = async (p: (typeof payments)[number]) => {
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: p.orderId, paymentId: p.id, amount: p.amount, reason: "Admin demo refund" }),
    });
    if (res.ok) { toast("Refund processed (Demo mode)", "success"); load(); }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
        <h2 className="font-display text-xl font-bold mb-4">Payment Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/8 text-[#a8a298]">
              <tr><th className="p-2.5">Order</th><th className="p-2.5">Guest</th><th className="p-2.5">Provider / Method</th><th className="p-2.5">Amount</th><th className="p-2.5">Status</th><th className="p-2.5 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.slice(0, 30).map((p) => (
                <tr key={p.id}>
                  <td className="p-2.5 font-bold">{p.order.orderNumber}</td>
                  <td className="p-2.5">{p.order.user.name}</td>
                  <td className="p-2.5">{p.provider} / {p.method}</td>
                  <td className="p-2.5 font-bold text-[#e3c278]">{formatINR(p.amount)}</td>
                  <td className="p-2.5"><span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold">{p.status}</span></td>
                  <td className="p-2.5 text-right">
                    {p.status === "CAPTURED" && (
                      <button onClick={() => issueRefund(p)} className="rounded-lg border border-rose-500/40 px-2.5 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10">
                        Refund (Demo)
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
        <h3 className="font-display text-lg font-bold mb-3">Refund History ({refunds.length})</h3>
        <div className="space-y-2 text-xs">
          {refunds.map((r) => (
            <div key={r.id} className="flex justify-between rounded-xl border border-white/6 bg-[#0d0d11] p-3">
              <span><strong>{r.order.orderNumber}</strong> — {r.reason}</span>
              <span className="font-bold text-rose-300">{formatINR(r.amount)} ({r.status})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminDeliveryModule() {
  const { toast } = useApp();
  const [areas, setAreas] = useState<{ id: string; name: string; pincodesJson: string; minOrderValue: number; baseDeliveryFee: number; freeDeliveryThreshold: number; estimatedMins: number; isPaused: boolean; isActive: boolean }[]>([]);
  const [partners, setPartners] = useState<{ id: string; name: string; code: string; baseCost: number; costPerKm: number; avgPickupMins: number; isEnabled: boolean; isSimulated: boolean; healthStatus: string }[]>([]);
  const [newArea, setNewArea] = useState({ name: "", pincodes: "", minOrderValue: "199", baseDeliveryFee: "35", estimatedMins: "30" });

  const load = useCallback(async () => {
    const [aRes, pRes] = await Promise.all([fetch("/api/delivery/areas"), fetch("/api/delivery/partners")]);
    if (aRes.ok) setAreas((await aRes.json()).areas || []);
    if (pRes.ok) setPartners((await pRes.json()).partners || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const addArea = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/delivery/areas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newArea) });
    if (res.ok) { toast("Delivery area added", "success"); setNewArea({ name: "", pincodes: "", minOrderValue: "199", baseDeliveryFee: "35", estimatedMins: "30" }); load(); }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Delivery Areas & Charges (Warangal Demo)</h2>
        </div>
        <form onSubmit={addArea} className="grid gap-2 sm:grid-cols-6">
          <input required value={newArea.name} onChange={(e) => setNewArea({ ...newArea, name: e.target.value })} placeholder="Area Name" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs sm:col-span-2" />
          <input required value={newArea.pincodes} onChange={(e) => setNewArea({ ...newArea, pincodes: e.target.value })} placeholder="Pincodes (506001)" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input type="number" value={newArea.minOrderValue} onChange={(e) => setNewArea({ ...newArea, minOrderValue: e.target.value })} placeholder="Min ₹" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input type="number" value={newArea.baseDeliveryFee} onChange={(e) => setNewArea({ ...newArea, baseDeliveryFee: e.target.value })} placeholder="Fee ₹" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <button className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#e06120] py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Add</button>
        </form>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {areas.map((a) => (
            <div key={a.id} className="rounded-xl border border-white/8 bg-[#0d0d11] p-4 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm text-[#f7f3eb]">{a.name}</strong>
                <button
                  onClick={async () => {
                    await fetch("/api/delivery/areas", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, isPaused: !a.isPaused }) });
                    load();
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${a.isPaused ? "bg-amber-500/20 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}
                >
                  {a.isPaused ? "Paused" : "Active"}
                </button>
              </div>
              <div className="text-[#a8a298]">Pincodes: {safeJsonParse<string[]>(a.pincodesJson, []).join(", ")}</div>
              <div className="text-[#d5cfc4]">Base Fee: ₹{a.baseDeliveryFee} • Min: ₹{a.minOrderValue} • Free &ge; ₹{a.freeDeliveryThreshold} • {a.estimatedMins}m</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Delivery Partner Adapters (Simulated)</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {partners.map((p) => (
            <div key={p.id} className="rounded-xl border border-white/8 bg-[#0d0d11] p-4 text-xs space-y-2">
              <div className="flex justify-between items-center">
                <strong className="text-sm text-[#f7f3eb]">{p.name}</strong>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">SIMULATED</span>
              </div>
              <div className="text-[#a8a298]">Base ₹{p.baseCost} + ₹{p.costPerKm}/km • Avg Pickup {p.avgPickupMins}m</div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={async () => {
                    await fetch("/api/delivery/partners", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, isEnabled: !p.isEnabled }) });
                    load();
                  }}
                  className={`flex-1 rounded-lg py-1.5 font-bold ${p.isEnabled ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-[#a8a298]"}`}
                >
                  {p.isEnabled ? "Enabled" : "Disabled"}
                </button>
                <button
                  onClick={async () => {
                    const next = p.healthStatus === "DOWN" ? "OK" : "DOWN";
                    await fetch("/api/delivery/partners", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, healthStatus: next }) });
                    load();
                    toast(`${p.name} set to ${next}`, "info");
                  }}
                  className={`rounded-lg px-2.5 py-1.5 font-bold ${p.healthStatus === "DOWN" ? "bg-rose-500/20 text-rose-300" : "bg-white/5 text-[#d5cfc4]"}`}
                >
                  {p.healthStatus === "DOWN" ? "Offline" : "Sim Outage"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminPrinterModule() {
  const { toast } = useApp();
  const [jobs, setJobs] = useState<{ id: string; kotNumber: string; paperWidth: string; status: string; isSimulated: boolean; errorMessage: string | null; payloadText: string; createdAt: string; order: { orderNumber: string } }[]>([]);
  const [preview, setPreview] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/print-jobs");
    if (res.ok) setJobs((await res.json()).printJobs || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const testPrint = async (width: "58mm" | "80mm", simFail = false) => {
    const res = await fetch("/api/print-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TEST", paperWidth: width, simulateFailure: simFail }),
    });
    const d = await res.json();
    if (res.ok) {
      setPreview(d.printJob?.payloadText || null);
      toast(simFail ? "Simulated print failure logged" : `Test KOT (${width}) queued!`, simFail ? "error" : "success");
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Kitchen Printer & KOT Queue</h2>
          <p className="text-xs text-amber-300 flex items-center gap-1 mt-0.5"><AlertTriangle className="h-3.5 w-3.5" /> Simulated ESC/POS print queue — configure PRINT_BRIDGE_URL for thermal hardware</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => testPrint("80mm")} className="inline-flex items-center gap-1.5 rounded-xl bg-[#e06120] px-4 py-2 text-xs font-bold text-white"><Printer className="h-3.5 w-3.5" /> Test 80mm KOT</button>
          <button onClick={() => testPrint("58mm")} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold">Test 58mm</button>
          <button onClick={() => testPrint("80mm", true)} className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">Sim Failure</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#15151a]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/8 bg-[#101014] text-[#a8a298]">
            <tr><th className="p-3.5">KOT</th><th className="p-3.5">Order</th><th className="p-3.5">Size</th><th className="p-3.5">Status</th><th className="p-3.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {jobs.map((j) => (
              <tr key={j.id} className="hover:bg-white/[0.02]">
                <td className="p-3.5 font-bold text-[#e3c278] whitespace-nowrap">{j.kotNumber}</td>
                <td className="p-3.5 whitespace-nowrap">{j.order.orderNumber}</td>
                <td className="p-3.5 whitespace-nowrap">{j.paperWidth}</td>
                <td className="p-3.5">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${j.status === "FAILED" ? "bg-rose-500/20 text-rose-300" : "bg-emerald-500/15 text-emerald-300"}`}>
                    {j.status}
                  </span>
                  {j.errorMessage && <div className="text-[10px] text-rose-300 mt-0.5">{j.errorMessage}</div>}
                </td>
                <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                  <button onClick={() => setPreview(j.payloadText)} className="text-[#e3c278] hover:underline font-semibold">Preview</button>
                  {j.status === "FAILED" && (
                    <button
                      onClick={async () => {
                        await fetch("/api/print-jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "RETRY", jobId: j.id }) });
                        toast("Print job retried", "success");
                        load();
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#e06120] px-2.5 py-1 text-[10px] font-bold text-white"
                    >
                      <RefreshCw className="h-3 w-3" /> Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreview(null)}
        >
          <div className="w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-xs text-[#e3c278] font-semibold px-1">
              <span>KOT Thermal Preview</span>
              <button onClick={() => setPreview(null)} className="text-[#a8a298] hover:text-white" aria-label="Close preview">
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="rounded-2xl border border-dashed border-[#c9a255]/50 bg-[#f7f3eb] p-5 text-[#18181b] font-mono text-[11px] leading-relaxed whitespace-pre-wrap shadow-2xl max-h-[75vh] overflow-y-auto">
              {preview}
            </pre>
            <button onClick={() => setPreview(null)} className="w-full rounded-xl bg-[#e06120] py-2.5 text-sm font-bold text-white hover:bg-[#f0732d]">
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminReviewsStaffModule({ mode }: { mode: "reviews" | "staff" }) {
  const { toast } = useApp();
  const [reviews, setReviews] = useState<{ id: string; authorName: string; rating: number; comment: string; isApproved: boolean; isDemo: boolean }[]>([]);
  const [staff, setStaff] = useState<{ id: string; name: string; email: string; isActive: boolean; role: { displayName: string } }[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string; displayName: string; permissions: string }[]>([]);

  const load = useCallback(async () => {
    if (mode === "reviews") {
      const r = await fetch("/api/admin/reviews");
      if (r.ok) setReviews((await r.json()).reviews || []);
    } else {
      const r = await fetch("/api/admin/staff");
      if (r.ok) {
        const d = await r.json();
        setStaff(d.staff || []);
        setRoles(d.roles || []);
      }
    }
  }, [mode]);
  useEffect(() => { load(); }, [load]);

  if (mode === "reviews") {
    return (
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-bold">Customer Reviews Moderation</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-sm">{r.authorName}</strong>
                <span className="flex items-center gap-0.5 text-[#e3c278]"><Star className="h-3.5 w-3.5 fill-[#e3c278]" /> {r.rating}</span>
              </div>
              <p className="text-[#d5cfc4]">{r.comment}</p>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={async () => {
                    await fetch("/api/admin/reviews", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, isApproved: !r.isApproved }) });
                    load();
                    toast("Review updated", "success");
                  }}
                  className={`rounded-lg px-3 py-1 font-bold ${r.isApproved ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}
                >
                  {r.isApproved ? "Visible" : "Hidden"}
                </button>
                <button onClick={async () => { await fetch(`/api/admin/reviews?id=${r.id}`, { method: "DELETE" }); load(); }} className="text-rose-400 px-2">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
        <h2 className="font-display text-xl font-bold mb-4">Staff Accounts</h2>
        <div className="space-y-2 text-xs">
          {staff.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/6 bg-[#0d0d11] p-3.5">
              <div><strong className="text-[#f7f3eb]">{u.name}</strong> <span className="text-[#787268] ml-2">{u.email}</span></div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#c9a255]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#e3c278]">{u.role.displayName}</span>
                <button
                  onClick={async () => {
                    await fetch("/api/admin/staff", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: u.id, isActive: !u.isActive }) });
                    load();
                  }}
                  className={`text-[10px] font-bold ${u.isActive ? "text-emerald-400" : "text-rose-400"}`}
                >
                  {u.isActive ? "Active" : "Suspended"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
        <h3 className="font-display text-lg font-bold mb-3">Roles & Permissions Matrix</h3>
        <div className="grid gap-3 md:grid-cols-3">
          {roles.map((r) => (
            <div key={r.id} className="rounded-xl border border-white/6 bg-[#0d0d11] p-4 text-xs">
              <div className="font-bold text-[#e3c278]">{r.displayName}</div>
              <div className="text-[#787268] mt-1 font-mono text-[10px]">{r.permissions}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
