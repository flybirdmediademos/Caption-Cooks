"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, ChefHat, Truck, ArrowLeft } from "lucide-react";
import { DemoLoginPanel } from "@/components/demo-login-panel";
import { useApp } from "@/components/providers";

export function StaffLoginView({
  portal,
  title,
  subtitle,
  expectedRole,
  redirectTo,
}: {
  portal: "admin" | "kitchen" | "delivery";
  title: string;
  subtitle: string;
  expectedRole: string;
  redirectTo: string;
}) {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const Icon = portal === "admin" ? ShieldCheck : portal === "kitchen" ? ChefHat : Truck;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Invalid credentials", "error");
        return;
      }
      await refreshAuth();
      toast(`Welcome, ${data.user.name}`, "success");
      router.push(redirectTo);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090b] p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#141418] p-7 shadow-2xl">
        <Link href="/" className="mb-5 inline-flex items-center gap-1.5 text-xs text-[#a8a298] hover:text-[#e3c278]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Storefront
        </Link>
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e06120]/15 border border-[#e06120]/30 text-[#e06120]">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#f7f3eb]">{title}</h1>
            <p className="text-xs text-[#a8a298]">{subtitle}</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Staff Email" className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] px-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-white/10 bg-[#0c0c0f] px-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
          <button disabled={busy} className="w-full rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white hover:bg-[#f0732d] disabled:opacity-50">
            {busy ? "Signing in..." : `Sign In to ${title}`}
          </button>
        </form>
        <DemoLoginPanel highlightRole={expectedRole} />
      </div>
    </div>
  );
}
