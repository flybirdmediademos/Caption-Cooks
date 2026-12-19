"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ChefHat, Truck, UserCheck, AlertCircle } from "lucide-react";
import { useApp } from "@/components/providers";

const DEMO_ROLES = [
  { role: "SUPER_ADMIN", label: "Super Admin", email: "admin@captioncook.demo", pass: "Admin@123", redirect: "/admin", icon: ShieldCheck, color: "text-[#e3c278] border-[#c9a255]/40 bg-[#c9a255]/10" },
  { role: "KITCHEN_STAFF", label: "Kitchen Staff", email: "kitchen@captioncook.demo", pass: "Kitchen@123", redirect: "/kitchen", icon: ChefHat, color: "text-orange-300 border-orange-500/40 bg-orange-500/10" },
  { role: "DELIVERY_MANAGER", label: "Delivery Manager", email: "delivery@captioncook.demo", pass: "Delivery@123", redirect: "/delivery", icon: Truck, color: "text-sky-300 border-sky-500/40 bg-sky-500/10" },
  { role: "CUSTOMER", label: "Customer", email: "customer@captioncook.demo", pass: "Customer@123", redirect: "/", icon: UserCheck, color: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10" },
] as const;

export function DemoLoginPanel({ highlightRole }: { highlightRole?: string }) {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [busyRole, setBusyRole] = useState<string | null>(null);

  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") return null;

  const loginAsDemo = async (role: string, redirect: string) => {
    setBusyRole(role);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Demo login failed", "error");
        return;
      }
      await refreshAuth();
      toast(`Signed in as ${data.user.name}`, "success");
      router.push(redirect);
      router.refresh();
    } catch {
      toast("Network error during demo login", "error");
    } finally {
      setBusyRole(null);
    }
  };

  return (
    <div className="mt-6 rounded-2xl border border-[#c9a255]/25 bg-[#121216] p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#e3c278]">
        <AlertCircle className="h-3.5 w-3.5" />
        Demo Environment — One-Click Role Access
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {DEMO_ROLES.map((d) => {
          const Icon = d.icon;
          const active = highlightRole === d.role;
          return (
            <button
              key={d.role}
              disabled={busyRole !== null}
              onClick={() => loginAsDemo(d.role, d.redirect)}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition hover:brightness-110 disabled:opacity-50 ${d.color} ${active ? "ring-2 ring-white/30" : ""}`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  <Icon className="h-3.5 w-3.5" /> {d.label}
                </span>
                <span className="text-[10px] opacity-80">
                  {busyRole === d.role ? "Signing in..." : "Enter →"}
                </span>
              </div>
              <div className="mt-1 text-[10px] opacity-75 truncate w-full">{d.email}</div>
              <div className="text-[10px] opacity-60">Pass: {d.pass}</div>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-[10px] text-[#787268]">
        Disabled automatically when <code className="text-[#a8a298]">ALLOW_DEMO_LOGIN=false</code> in production.
      </p>
    </div>
  );
}
