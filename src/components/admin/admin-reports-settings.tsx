"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Printer, Send, Save, ShieldCheck } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useApp } from "@/components/providers";
import { formatDateTimeIST, formatINR } from "@/lib/utils";

export function AdminReportsModule() {
  const [data, setData] = useState<{
    summary: Record<string, number>;
    itemSales: { name: string; qty: number; revenue: number }[];
    categorySales: { category: string; qty: number; revenue: number }[];
    paymentBreakdown: { method: string; count: number; amount: number }[];
    partnerCosts: { partner: string; trips: number; totalCost: number }[];
    peakHours: { hour: string; orders: number }[];
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/reports").then((r) => r.json()).then(setData);
  }, []);

  if (!data) return <div className="h-64 skeleton rounded-2xl" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Sales & Order Reports</h2>
          <p className="text-xs text-[#a8a298]">Calculated live from database records</p>
        </div>
        <div className="flex gap-2">
          <a href="/api/admin/reports?format=csv" className="inline-flex items-center gap-1.5 rounded-xl bg-[#e06120] px-4 py-2 text-xs font-bold text-white">
            <Download className="h-3.5 w-3.5" /> Export CSV
          </a>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold">
            <Printer className="h-3.5 w-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Gross Revenue", val: formatINR(data.summary.grossRevenue) },
          { label: "Valid Orders", val: `${data.summary.validOrders} / ${data.summary.totalOrders}` },
          { label: "Total Discounts", val: formatINR(data.summary.totalDiscounts) },
          { label: "Avg Order Value", val: formatINR(data.summary.avgOrderValue) },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
            <div className="text-xs text-[#a8a298]">{k.label}</div>
            <div className="mt-1 text-2xl font-bold text-[#e3c278]">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
          <h3 className="font-display text-lg font-bold mb-4">Category-wise Revenue</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categorySales.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis dataKey="category" stroke="#a8a298" fontSize={10} />
                <YAxis stroke="#a8a298" fontSize={10} />
                <Tooltip contentStyle={{ background: "#141418", border: "1px solid #333" }} />
                <Bar dataKey="revenue" fill="#e06120" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
          <h3 className="font-display text-lg font-bold mb-4">Peak Ordering Hours</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.peakHours}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis dataKey="hour" stroke="#a8a298" fontSize={10} />
                <YAxis stroke="#a8a298" fontSize={10} />
                <Tooltip contentStyle={{ background: "#141418", border: "1px solid #333" }} />
                <Bar dataKey="orders" fill="#c9a255" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
          <h3 className="font-display text-lg font-bold mb-3">Best-Selling Dishes</h3>
          <div className="space-y-2 text-xs">
            {data.itemSales.slice(0, 8).map((i) => (
              <div key={i.name} className="flex justify-between rounded-lg bg-[#0d0d11] px-3 py-2">
                <span className="font-semibold">{i.name} <span className="text-[#787268]">({i.qty} sold)</span></span>
                <span className="text-[#e3c278] font-bold">{formatINR(i.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold mb-3">Delivery Partner Costs</h3>
            {data.partnerCosts.map((p) => (
              <div key={p.partner} className="flex justify-between rounded-lg bg-[#0d0d11] px-3 py-2 mb-2 text-xs">
                <span>{p.partner} ({p.trips} trips)</span>
                <span className="font-bold text-[#e3c278]">{formatINR(p.totalCost)}</span>
              </div>
            ))}
          </div>
          <div>
            <h3 className="font-display text-lg font-bold mb-2">Payment Methods</h3>
            {data.paymentBreakdown.map((p) => (
              <div key={p.method} className="flex justify-between text-xs py-1 text-[#d5cfc4]">
                <span>{p.method} ({p.count} orders)</span>
                <strong>{formatINR(p.amount)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminNotificationsModule() {
  const { toast } = useApp();
  const [templates, setTemplates] = useState<{ id: string; eventKey: string; channel: string; title: string; body: string; isEnabled: boolean }[]>([]);
  const [logs, setLogs] = useState<{ id: string; channel: string; eventKey: string; recipient: string; messageBody: string; status: string; createdAt: string }[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/notifications");
    if (res.ok) {
      const d = await res.json();
      setTemplates(d.templates || []);
      setLogs(d.logs || []);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const sendTest = async (channel: "WHATSAPP" | "SMS") => {
    const res = await fetch("/api/admin/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, recipient: "9000000004" }),
    });
    if (res.ok) { toast(`Simulated ${channel} message logged!`, "success"); load(); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">WhatsApp & SMS Notifications</h2>
          <p className="text-xs text-amber-300">Demo Mode: simulated logs only — no real WhatsApp/SMS messages sent.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => sendTest("WHATSAPP")} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"><Send className="h-3.5 w-3.5" /> Test WhatsApp</button>
          <button onClick={() => sendTest("SMS")} className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white"><Send className="h-3.5 w-3.5" /> Test SMS</button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-2 max-h-[500px] overflow-y-auto">
          <h3 className="font-display text-lg font-bold mb-2">Templates</h3>
          {templates.map((t) => (
            <div key={t.id} className="rounded-xl border border-white/6 bg-[#0d0d11] p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="font-bold text-[#e3c278]">{t.eventKey} • {t.channel}</span>
                <button
                  onClick={async () => {
                    await fetch("/api/admin/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: t.id, isEnabled: !t.isEnabled }) });
                    load();
                  }}
                  className={t.isEnabled ? "text-emerald-400 font-bold" : "text-rose-400 font-bold"}
                >
                  {t.isEnabled ? "ON" : "OFF"}
                </button>
              </div>
              <p className="text-[#a8a298]">{t.body}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-2 max-h-[500px] overflow-y-auto">
          <h3 className="font-display text-lg font-bold mb-2">Simulated Delivery Logs ({logs.length})</h3>
          {logs.map((l) => (
            <div key={l.id} className="rounded-xl border border-white/6 bg-[#0d0d11] p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className={`font-bold ${l.channel === "WHATSAPP" ? "text-emerald-400" : "text-sky-400"}`}>{l.channel} • {l.eventKey}</span>
                <span className="text-[10px] text-[#787268]">{formatDateTimeIST(l.createdAt)}</span>
              </div>
              <div className="text-[#d5cfc4]">{l.messageBody}</div>
              <div className="text-[10px] text-[#787268]">To: {l.recipient} • {l.status}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsModule() {
  const { toast } = useApp();
  const [settings, setSettings] = useState<Record<string, string | number | boolean>>({});
  const [integrations, setIntegrations] = useState<Record<string, unknown>>({});

  useEffect(() => {
    fetch("/api/admin/settings").then((r) => r.json()).then((d) => {
      setSettings(d.settings || {});
      setIntegrations(d.integrations || {});
    });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ group: "RESTAURANT", settings }),
    });
    if (res.ok) toast("Settings saved! Live storefront updated.", "success");
    else toast("Failed to save settings", "error");
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold">Restaurant Settings, Content & Integrations</h2>
        <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#e06120] px-5 py-2.5 text-xs font-bold text-white"><Save className="h-4 w-4" /> Save All</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3 text-xs">
          <h3 className="font-display text-lg font-bold">Brand & Contact</h3>
          {(["brandName", "tagline", "ownerName", "address", "phone", "whatsapp", "email", "operatingHours"] as const).map((k) => (
            <div key={k}>
              <label className="block text-[#a8a298] mb-1 capitalize">{k}</label>
              <input value={String(settings[k] ?? "")} onChange={(e) => setSettings({ ...settings, [k]: e.target.value })} className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-sm text-[#f7f3eb]" />
            </div>
          ))}
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3 text-xs">
            <h3 className="font-display text-lg font-bold">Tax, Delivery & Printer Rules</h3>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-[#a8a298] block mb-1">GST (%)</label><input type="number" value={Number(settings.gstPct ?? 5)} onChange={(e) => setSettings({ ...settings, gstPct: Number(e.target.value) })} className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2" /></div>
              <div><label className="text-[#a8a298] block mb-1">Packaging Fee (₹)</label><input type="number" value={Number(settings.packagingFee ?? 20)} onChange={(e) => setSettings({ ...settings, packagingFee: Number(e.target.value) })} className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2" /></div>
              <div><label className="text-[#a8a298] block mb-1">KOT Paper Width</label><select value={String(settings.printerPaperWidth || "80mm")} onChange={(e) => setSettings({ ...settings, printerPaperWidth: e.target.value })} className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2"><option value="80mm">80mm</option><option value="58mm">58mm</option></select></div>
              <div><label className="text-[#a8a298] block mb-1">Auto Partner Mode</label><select value={String(settings.deliverySelectionMode || "BALANCED")} onChange={(e) => setSettings({ ...settings, deliverySelectionMode: e.target.value })} className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2"><option value="BALANCED">Balanced</option><option value="LOWEST_COST">Lowest Cost</option><option value="FASTEST">Fastest</option><option value="MANUAL">Manual</option></select></div>
            </div>
            <label className="flex items-center gap-2 pt-2"><input type="checkbox" checked={Boolean(settings.autoPrintKot)} onChange={(e) => setSettings({ ...settings, autoPrintKot: e.target.checked })} className="accent-[#e06120]" /> Auto-create KOT Print Job when Order Accepted</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(settings.deliveryPaused)} onChange={(e) => setSettings({ ...settings, deliveryPaused: e.target.checked })} className="accent-amber-500" /> Temporarily Pause All Delivery Services</label>
          </div>

          <div className="rounded-2xl border border-[#c9a255]/25 bg-[#15151a] p-5 space-y-2 text-xs">
            <h3 className="font-display text-lg font-bold flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#e3c278]" /> Integration Mode Status</h3>
            {Object.entries(integrations).map(([k, v]) => (
              <div key={k} className="flex justify-between py-1 border-b border-white/5">
                <span className="text-[#a8a298]">{k}</span>
                <span className="font-bold text-[#e3c278]">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}

export function AdminAuditLogsModule() {
  const [logs, setLogs] = useState<{ id: string; actorEmail: string; actorRole: string; action: string; entity: string; details: string | null; createdAt: string }[]>([]);
  useEffect(() => {
    fetch("/api/admin/audit-logs").then((r) => r.json()).then((d) => setLogs(d.logs || []));
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="font-display text-2xl font-bold">Security & Activity Audit Logs</h2>
      <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#15151a]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/8 text-[#a8a298]">
            <tr><th className="p-3">Time</th><th className="p-3">Actor</th><th className="p-3">Action</th><th className="p-3">Entity</th><th className="p-3">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-[#a8a298] whitespace-nowrap">{formatDateTimeIST(l.createdAt)}</td>
                <td className="p-3 font-semibold">{l.actorEmail} <span className="text-[#787268]">({l.actorRole})</span></td>
                <td className="p-3 font-bold text-[#e3c278]">{l.action}</td>
                <td className="p-3">{l.entity}</td>
                <td className="p-3 text-[#787268] max-w-xs truncate">{l.details || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
