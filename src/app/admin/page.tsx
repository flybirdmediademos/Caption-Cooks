"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Bell,
  ClipboardList,
  ChefHat,
  Printer,
  UtensilsCrossed,
  Layers,
  Package,
  Users,
  Tag,
  MapPin,
  Truck,
  CreditCard,
  BarChart3,
  Star,
  MessageSquare,
  UserCog,
  Settings,
  ShieldAlert,
  Menu,
  X,
  Volume2,
  VolumeX,
  LogOut,
  Flame,
  ExternalLink,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useApp, useRealtimeEvents } from "@/components/providers";
import { formatDateTimeIST, formatINR, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from "@/lib/utils";
import { AdminMenuModule, AdminCategoriesAddonsModule, AdminCouponsPromosModule } from "@/components/admin/admin-catalog-modules";
import { AdminCustomersModule, AdminPaymentsModule, AdminDeliveryModule, AdminPrinterModule, AdminReviewsStaffModule } from "@/components/admin/admin-ops-modules";
import { AdminReportsModule, AdminNotificationsModule, AdminSettingsModule, AdminAuditLogsModule } from "@/components/admin/admin-reports-settings";

type ModuleId =
  | "dashboard" | "live" | "orders" | "printer" | "menu" | "categories" | "inventory"
  | "customers" | "coupons" | "delivery" | "payments" | "reports" | "reviews"
  | "notifications" | "staff" | "settings" | "audit";

const SIDEBAR: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }>; href?: string }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "live", label: "Live Orders", icon: Bell },
  { id: "orders", label: "All Orders", icon: ClipboardList },
  { id: "printer", label: "KOT Printing", icon: Printer },
  { id: "menu", label: "Food Menu", icon: UtensilsCrossed },
  { id: "categories", label: "Categories & Add-ons", icon: Layers },
  { id: "inventory", label: "Inventory", icon: Package },
  { id: "customers", label: "Customers", icon: Users },
  { id: "coupons", label: "Coupons & Banners", icon: Tag },
  { id: "delivery", label: "Delivery & Partners", icon: MapPin },
  { id: "payments", label: "Payments & Refunds", icon: CreditCard },
  { id: "reports", label: "Sales Reports", icon: BarChart3 },
  { id: "reviews", label: "Reviews", icon: Star },
  { id: "notifications", label: "WhatsApp / SMS", icon: MessageSquare },
  { id: "staff", label: "Staff & Roles", icon: UserCog },
  { id: "settings", label: "Settings & Content", icon: Settings },
  { id: "audit", label: "Audit Logs", icon: ShieldAlert },
];

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.start();
    setTimeout(() => { osc.stop(); ctx.close(); }, 220);
  } catch {
    // browser blocked audio
  }
}

export default function AdminPage() {
  const router = useRouter();
  const { user, authLoading, logout, toast } = useApp();
  const [active, setActive] = useState<ModuleId>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [range, setRange] = useState("30d");

  const [overview, setOverview] = useState<{
    kpis: Record<string, number>;
    revenueSeries: { date: string; revenue: number; orders: number }[];
    bestSellers: { name: string; qty: number; revenue: number }[];
    recentOrders: { id: string; orderNumber: string; status: string; grandTotal: number; paymentMethod: string; createdAt: string; user: { name: string }; items: { quantity: number }[] }[];
  } | null>(null);

  const [orders, setOrders] = useState<{
    id: string; orderNumber: string; status: string; orderType: string; grandTotal: number;
    paymentMethod: string; paymentStatus: string; deliveryAreaName: string | null;
    createdAt: string; user: { name: string; phone: string | null };
    items: { id: string; itemName: string; quantity: number; variationName?: string | null }[];
    deliveryBooking?: { partner: { name: string }; status: string } | null;
  }[]>([]);

  const loadOverview = useCallback(async () => {
    const res = await fetch(`/api/admin/overview?range=${range}`, { cache: "no-store" });
    if (res.ok) setOverview(await res.json());
  }, [range]);

  const loadOrders = useCallback(async () => {
    const status = active === "live" ? "LIVE" : "ALL";
    const res = await fetch(`/api/orders?status=${status}&limit=100`, { cache: "no-store" });
    if (res.ok) setOrders((await res.json()).orders || []);
  }, [active]);

  useEffect(() => {
    if (!authLoading && user && ["SUPER_ADMIN", "STAFF"].includes(user.roleName)) {
      loadOverview();
      loadOrders();
    }
  }, [authLoading, user, loadOverview, loadOrders]);

  useRealtimeEvents(
    useCallback(
      (evt) => {
        if (!user) return;
        if (evt.type === "order:created") {
          toast(`New order received: ${evt.orderNumber || ""}!`, "info");
          if (soundEnabled) playBeep();
        }
        loadOverview();
        loadOrders();
      },
      [user, soundEnabled, toast, loadOverview, loadOrders]
    )
  );

  if (authLoading) {
    return <div className="min-h-screen bg-[#09090b] flex items-center justify-center text-[#a8a298]">Loading admin console...</div>;
  }

  if (!user || !["SUPER_ADMIN", "STAFF"].includes(user.roleName)) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-white/10 bg-[#141418] p-8">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#e06120] mb-3" />
          <h1 className="font-display text-2xl font-bold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-[#a8a298]">Sign in with your Super Admin credentials to manage Caption Cook.</p>
          <Link href="/admin/login" className="mt-6 inline-block rounded-full bg-[#e06120] px-7 py-3 text-sm font-bold text-white">
            Go to Admin Login
          </Link>
        </div>
      </div>
    );
  }

  const updateOrderStatus = async (id: string, status: string, prepMins?: number) => {
    const res = await fetch(`/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, ...(prepMins ? { estimatedPrepMins: prepMins } : {}) }),
    });
    const d = await res.json();
    if (res.ok) {
      toast(`Order updated to ${ORDER_STATUS_LABELS[status]}`, "success");
      loadOrders();
      loadOverview();
    } else toast(d.error || "Update failed", "error");
  };

  const assignPartnerQuick = async (orderId: string) => {
    const res = await fetch("/api/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, mode: "BALANCED" }),
    });
    const d = await res.json();
    if (res.ok) {
      toast(`Assigned ${d.booking?.partner?.name} (Balanced)`, "success");
      loadOrders();
    } else toast(d.error || "Assign failed", "error");
  };

  return (
    <div className="min-h-screen flex bg-[#09090b] text-[#f7f3eb]">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-white/8 bg-[#0e0e12] flex flex-col transition-transform lg:static lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between border-b border-white/8 px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e06120]">
              <Flame className="h-4 w-4 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-display text-base font-bold">Caption Cook</div>
              <div className="text-[10px] uppercase tracking-widest text-[#c9a255]">Admin Suite</div>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-[#a8a298]"><X className="h-5 w-5" /></button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {SIDEBAR.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => { setActive(item.id); setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                  active === item.id
                    ? "bg-[#e06120] text-white shadow-lg shadow-[#e06120]/20"
                    : "text-[#a8a298] hover:bg-white/5 hover:text-[#f7f3eb]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.id === "live" && (overview?.kpis.pendingOrders || 0) > 0 && (
                  <span className="ml-auto rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-black">
                    {overview?.kpis.pendingOrders}
                  </span>
                )}
              </button>
            );
          })}

          <div className="mt-4 border-t border-white/8 pt-3 space-y-1">
            <Link href="/kitchen" className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs text-orange-300 hover:bg-white/5">
              <ChefHat className="h-4 w-4" /> Kitchen Display <ExternalLink className="h-3 w-3 ml-auto" />
            </Link>
            <Link href="/delivery" className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs text-sky-300 hover:bg-white/5">
              <Truck className="h-4 w-4" /> Delivery Hub <ExternalLink className="h-3 w-3 ml-auto" />
            </Link>
          </div>
        </nav>

        <div className="border-t border-white/8 p-4">
          <div className="text-xs font-bold truncate">{user.name}</div>
          <div className="text-[10px] text-[#787268] truncate">{user.email}</div>
          <button
            onClick={async () => { await logout(); router.push("/admin/login"); }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 py-2 text-xs text-[#a8a298] hover:border-rose-500 hover:text-rose-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/8 bg-[#0e0e12]/90 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-[#f7f3eb]"><Menu className="h-5 w-5" /></button>
            <h1 className="font-display text-lg sm:text-xl font-bold capitalize">
              {SIDEBAR.find((s) => s.id === active)?.label || "Dashboard"}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                if (!soundEnabled) playBeep();
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                soundEnabled ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-white/10 text-[#a8a298]"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundEnabled ? "Alert Sound ON" : "Enable Sound"}</span>
            </button>
            <Link href="/" className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-[#e3c278] hover:border-[#c9a255]">
              View Website
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">
          {active === "dashboard" && overview && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1.5 rounded-xl border border-white/10 bg-[#141418] p-1 text-xs">
                  {[["today", "Today"], ["yesterday", "Yesterday"], ["7d", "7 Days"], ["30d", "30 Days"]].map(([k, lbl]) => (
                    <button key={k} onClick={() => setRange(k)} className={`rounded-lg px-3 py-1.5 font-semibold ${range === k ? "bg-[#e06120] text-white" : "text-[#a8a298]"}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-300">
                  Live DB Metrics • Demo Environment
                </span>
              </div>

              <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Total Revenue", val: formatINR(overview.kpis.totalRevenue), sub: `Today: ${formatINR(overview.kpis.todayRevenue)}` },
                  { label: "Total Orders", val: overview.kpis.totalOrders, sub: `Today: ${overview.kpis.todayOrders}` },
                  { label: "Pending / Active", val: overview.kpis.pendingOrders, sub: `Preparing: ${overview.kpis.preparingOrders} • Ready: ${overview.kpis.readyOrders}` },
                  { label: "Avg Order Value", val: formatINR(overview.kpis.avgOrderValue), sub: `Customers: ${overview.kpis.totalCustomers}` },
                  { label: "Online Revenue", val: formatINR(overview.kpis.onlineRevenue), sub: "Razorpay / Test" },
                  { label: "COD Revenue", val: formatINR(overview.kpis.codRevenue), sub: "Cash on Delivery" },
                  { label: "Delivered", val: overview.kpis.deliveredOrders, sub: `Out: ${overview.kpis.outForDelivery}` },
                  { label: "Cancelled / Failed KOT", val: `${overview.kpis.cancelledOrders} / ${overview.kpis.failedPrints}`, sub: `Refunded: ${overview.kpis.refundedOrders}` },
                ].map((c) => (
                  <div key={c.label} className="rounded-2xl border border-white/8 bg-[#15151a] p-4">
                    <div className="text-[11px] text-[#a8a298]">{c.label}</div>
                    <div className="mt-1 text-xl sm:text-2xl font-bold text-[#e3c278]">{c.val}</div>
                    <div className="mt-0.5 text-[10px] text-[#787268]">{c.sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl border border-white/8 bg-[#15151a] p-5">
                  <h2 className="font-display text-lg font-bold mb-4">Revenue Performance</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={overview.revenueSeries}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#e06120" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#e06120" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                        <XAxis dataKey="date" stroke="#a8a298" fontSize={10} />
                        <YAxis stroke="#a8a298" fontSize={10} />
                        <Tooltip contentStyle={{ background: "#141418", border: "1px solid #333" }} />
                        <Area type="monotone" dataKey="revenue" stroke="#e06120" fill="url(#revGrad)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
                  <h2 className="font-display text-lg font-bold mb-4">Top Selling Dishes</h2>
                  <div className="space-y-2.5 text-xs">
                    {overview.bestSellers.slice(0, 6).map((b, i) => (
                      <div key={b.name} className="flex items-center justify-between gap-2 rounded-xl bg-[#0d0d11] px-3 py-2.5">
                        <span className="truncate"><strong className="text-[#c9a255] mr-1.5">#{i + 1}</strong>{b.name}</span>
                        <span className="shrink-0 font-bold text-[#e3c278]">{formatINR(b.revenue)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {(active === "live" || active === "orders") && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold">{active === "live" ? "Live Active Orders" : "All Orders"} ({orders.length})</h2>
                <button onClick={loadOrders} className="rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold hover:border-[#c9a255]">Refresh</button>
              </div>
              <div className="space-y-3">
                {orders.map((o) => (
                  <div key={o.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-display text-lg font-bold text-[#f7f3eb]">{o.orderNumber}</span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${ORDER_STATUS_COLORS[o.status] || ""}`}>
                          {ORDER_STATUS_LABELS[o.status] || o.status}
                        </span>
                        <span className="text-xs text-[#a8a298]">{o.user.name} • {o.deliveryAreaName || o.orderType} • {formatDateTimeIST(o.createdAt)}</span>
                      </div>
                      <span className="text-base font-bold text-[#e3c278]">{formatINR(o.grandTotal)} <small className="text-[#787268] font-normal">({o.paymentMethod})</small></span>
                    </div>
                    <div className="text-xs text-[#d5cfc4]">
                      {o.items.map((i) => `${i.quantity}× ${i.itemName}${i.variationName ? ` (${i.variationName})` : ""}`).join(" • ")}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {o.status === "ORDER_PLACED" && (
                        <>
                          <button onClick={() => updateOrderStatus(o.id, "ORDER_CONFIRMED", 25)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Accept & Print KOT
                          </button>
                          <button onClick={() => updateOrderStatus(o.id, "CANCELLED")} className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 border border-rose-500/40 px-3 py-1.5 text-xs font-bold text-rose-300">
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {o.status === "ORDER_CONFIRMED" && (
                        <button onClick={() => updateOrderStatus(o.id, "PREPARING_FOOD")} className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white">Start Preparing</button>
                      )}
                      {o.status === "PREPARING_FOOD" && (
                        <button onClick={() => updateOrderStatus(o.id, "FOOD_READY")} className="rounded-lg bg-lime-600 px-3 py-1.5 text-xs font-bold text-white">Mark Food Ready</button>
                      )}
                      {["FOOD_READY", "ORDER_CONFIRMED", "PREPARING_FOOD"].includes(o.status) && o.orderType === "DELIVERY" && !o.deliveryBooking && (
                        <button onClick={() => assignPartnerQuick(o.id)} className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white">Auto-Assign Delivery</button>
                      )}
                      {o.status === "DELIVERY_PARTNER_ASSIGNED" && (
                        <button onClick={() => updateOrderStatus(o.id, "OUT_FOR_DELIVERY")} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">Out for Delivery</button>
                      )}
                      {o.status === "OUT_FOR_DELIVERY" && (
                        <button onClick={() => updateOrderStatus(o.id, "DELIVERED")} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Mark Delivered</button>
                      )}
                      <Link href={`/track/${o.orderNumber}`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#e3c278] hover:border-[#c9a255]">Track</Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {active === "printer" && <AdminPrinterModule />}
          {active === "menu" && <AdminMenuModule mode="menu" />}
          {active === "inventory" && <AdminMenuModule mode="inventory" />}
          {active === "categories" && <AdminCategoriesAddonsModule />}
          {active === "coupons" && <AdminCouponsPromosModule />}
          {active === "customers" && <AdminCustomersModule />}
          {active === "payments" && <AdminPaymentsModule />}
          {active === "delivery" && <AdminDeliveryModule />}
          {active === "reports" && <AdminReportsModule />}
          {active === "reviews" && <AdminReviewsStaffModule mode="reviews" />}
          {active === "staff" && <AdminReviewsStaffModule mode="staff" />}
          {active === "notifications" && <AdminNotificationsModule />}
          {active === "settings" && <AdminSettingsModule />}
          {active === "audit" && <AdminAuditLogsModule />}
        </main>
      </div>
    </div>
  );
}
