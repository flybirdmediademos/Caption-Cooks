"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, Tag, Sparkles, ArrowRight } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { useApp } from "@/components/providers";
import { sanitizeImageUrl } from "@/lib/utils";

export default function OffersPage() {
  const { toast } = useApp();
  const [coupons, setCoupons] = useState<{ id: string; code: string; title: string; description: string | null; discountType: string; discountValue: number; minOrderValue: number; maxDiscount: number | null; firstOrderOnly: boolean }[]>([]);
  const [promotions, setPromotions] = useState<{ id: string; title: string; description: string | null; badgeText: string | null; couponCode: string | null; imageUrl: string | null }[]>([]);

  useEffect(() => {
    fetch("/api/catalog")
      .then((r) => r.json())
      .then((d) => {
        setCoupons(d.coupons || []);
        setPromotions(d.promotions || []);
      });
  }, []);

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code);
    toast(`Copied coupon ${code}! Apply at checkout.`, "success");
  };

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-10">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
            <Sparkles className="h-3.5 w-3.5" /> Exclusive Deals
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold">Special Offers & Coupons</h1>
          <p className="mt-2 text-sm text-[#a8a298]">
            Copy any active coupon and apply it at checkout. All eligibility & discounts are verified on the server.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 mb-12">
          {coupons.map((c) => (
            <div key={c.id} className="rounded-2xl border border-dashed border-[#c9a255]/45 bg-[#15151a] p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e06120]/15 px-3 py-1 text-xs font-bold text-[#e06120]">
                    <Tag className="h-3 w-3" /> {c.discountType.replace("_", " ")}
                  </span>
                  {c.firstOrderOnly && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      First Order
                    </span>
                  )}
                </div>
                <h2 className="mt-4 font-display text-xl font-bold">{c.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a8a298]">{c.description}</p>
                <div className="mt-3 text-[11px] text-[#787268]">
                  Min order ₹{c.minOrderValue}
                  {c.maxDiscount ? ` • Max discount ₹${c.maxDiscount}` : ""}
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl border border-white/10 bg-[#0d0d11] p-2.5">
                <code className="pl-2 text-sm font-bold tracking-widest text-[#e3c278]">{c.code}</code>
                <button
                  onClick={() => copy(c.code)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#e06120] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#f0732d]"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          ))}
        </div>

        <h2 className="mb-5 font-display text-2xl font-bold">Featured Combos & Promotions</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {promotions.map((p) => (
            <div key={p.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#15151a]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sanitizeImageUrl(p.imageUrl)} alt={p.title} className="h-44 w-full object-cover" />
              <div className="p-5">
                <span className="rounded-full bg-[#c9a255]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#e3c278]">
                  {p.badgeText || "PROMO"}
                </span>
                <h3 className="mt-2 font-display text-lg font-bold">{p.title}</h3>
                <p className="mt-1 text-xs text-[#a8a298] leading-relaxed">{p.description}</p>
                <Link href="/menu" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#e06120] hover:underline">
                  Order Now <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </StorefrontShell>
  );
}
