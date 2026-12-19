"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Flame, Lock, Mail, Phone, User } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { DemoLoginPanel } from "@/components/demo-login-panel";
import { useApp } from "@/components/providers";

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth, toast } = useApp();
  const [mode, setMode] = useState<"LOGIN" | "REGISTER" | "OTP">("LOGIN");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [otpTarget, setOtpTarget] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSentInfo, setOtpSentInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Login failed", "error");
        return;
      }
      await refreshAuth();
      toast(`Welcome back, ${data.user.name}!`, "success");
      const r = data.user.roleName;
      router.push(r === "SUPER_ADMIN" ? "/admin" : r === "KITCHEN_STAFF" ? "/kitchen" : r === "DELIVERY_MANAGER" ? "/delivery" : "/account");
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email: identifier, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Registration failed", "error");
        return;
      }
      await refreshAuth();
      toast("Account created! Welcome to Caption Cook.", "success");
      router.push("/account");
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEND", target: otpTarget, purpose: "LOGIN" }),
      });
      const data = await res.json();
      if (res.ok) {
        setOtpSentInfo(data.message || "Simulated OTP generated.");
        if (data.demoOtp) setOtpCode(data.demoOtp);
        toast("Simulated OTP sent", "info");
      } else {
        toast(data.error || "Could not send OTP", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "VERIFY", target: otpTarget, code: otpCode, purpose: "LOGIN" }),
      });
      const data = await res.json();
      if (res.ok) {
        await refreshAuth();
        toast("Signed in via OTP!", "success");
        router.push("/account");
      } else {
        toast(data.error || "Invalid OTP", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-white/10 bg-[#15151a] p-6 sm:p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e06120] to-[#b84610]">
              <Flame className="h-6 w-6 text-white" />
            </div>
            <h1 className="font-display text-3xl font-bold">Caption Cook</h1>
            <p className="mt-1 text-xs text-[#a8a298]">Sign in to order, track & manage favourites</p>
          </div>

          <div className="mb-6 grid grid-cols-3 rounded-xl border border-white/10 bg-[#0d0d11] p-1 text-xs font-semibold">
            {(["LOGIN", "REGISTER", "OTP"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-lg py-2 transition ${mode === m ? "bg-[#e06120] text-white" : "text-[#a8a298]"}`}
              >
                {m === "LOGIN" ? "Sign In" : m === "REGISTER" ? "Register" : "OTP Login"}
              </button>
            ))}
          </div>

          {mode === "LOGIN" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or mobile number" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <button disabled={busy} className="w-full rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white hover:bg-[#f0732d] disabled:opacity-50">
                {busy ? "Signing in..." : "Sign In"}
              </button>
            </form>
          )}

          {mode === "REGISTER" && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email Address" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
                <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create Password (min 6 chars)" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] pl-10 pr-4 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
              </div>
              <button disabled={busy} className="w-full rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white hover:bg-[#f0732d] disabled:opacity-50">
                {busy ? "Creating..." : "Create Account"}
              </button>
            </form>
          )}

          {mode === "OTP" && (
            <form onSubmit={verifyOtp} className="space-y-4">
              <div className="flex gap-2">
                <input required value={otpTarget} onChange={(e) => setOtpTarget(e.target.value)} placeholder="Registered email or phone" className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-3 text-sm focus:border-[#e06120] focus:outline-none" />
                <button type="button" onClick={sendOtp} disabled={busy || otpTarget.length < 5} className="rounded-xl border border-[#c9a255]/50 px-3.5 text-xs font-bold text-[#e3c278] disabled:opacity-50">
                  Send OTP
                </button>
              </div>
              {otpSentInfo && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                  {otpSentInfo}
                </div>
              )}
              <input required value={otpCode} onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit OTP" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-3 text-sm tracking-widest text-center focus:border-[#e06120] focus:outline-none" />
              <button disabled={busy || otpCode.length !== 6} className="w-full rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white disabled:opacity-50">
                Verify & Sign In
              </button>
            </form>
          )}

          <DemoLoginPanel highlightRole="CUSTOMER" />
        </div>
      </div>
    </StorefrontShell>
  );
}
