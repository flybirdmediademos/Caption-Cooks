"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";

export default function TrackLookupPage() {
  const router = useRouter();
  const [orderNum, setOrderNum] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNum.trim()) return;
    router.push(`/track/${orderNum.trim().toUpperCase()}`);
  };

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#e06120]/15 text-[#e06120]">
          <MapPin className="h-8 w-8" />
        </div>
        <h1 className="font-display text-4xl font-bold">Live Order Tracking</h1>
        <p className="mt-2 text-sm text-[#a8a298]">
          Enter your Caption Cook order number (e.g. CC-2026-1109) to follow real-time kitchen & delivery updates.
        </p>
        <form onSubmit={submit} className="mt-7 flex gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
            <input
              value={orderNum}
              onChange={(e) => setOrderNum(e.target.value)}
              placeholder="CC-2026-1109"
              className="w-full rounded-xl border border-white/10 bg-[#15151a] pl-10 pr-4 py-3 text-sm uppercase focus:border-[#e06120] focus:outline-none"
            />
          </div>
          <button type="submit" className="rounded-xl bg-[#e06120] px-6 py-3 text-sm font-bold text-white hover:bg-[#f0732d]">
            Track
          </button>
        </form>
        <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs">
          <span className="text-[#787268]">Try active demo orders:</span>
          {["CC-2026-1109", "CC-2026-1110", "CC-2026-1105"].map((id) => (
            <button
              key={id}
              onClick={() => router.push(`/track/${id}`)}
              className="rounded-full border border-[#c9a255]/30 bg-[#15151a] px-3 py-1 text-[#e3c278] hover:border-[#e06120]"
            >
              {id}
            </button>
          ))}
        </div>
      </div>
    </StorefrontShell>
  );
}
