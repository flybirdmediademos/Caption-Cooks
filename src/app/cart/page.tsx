"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShoppingBag, Trash2, Tag, ArrowRight, AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { VegMark } from "@/components/food-card";
import { useApp } from "@/components/providers";
import { formatINR, sanitizeImageUrl } from "@/lib/utils";

interface ServerPricing {
  subtotal: number;
  discountAmount: number;
  coupon: { code: string; title: string; discountType: string; discountAmount: number } | null;
  couponError: string | null;
  deliveryFee: number;
  packagingFee: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
  estimatedDeliveryMins: number;
  deliveryCheck: { serviceable: boolean; areaName?: string; minOrderValue: number; reason?: string } | null;
  errors: string[];
}

export default function CartPage() {
  const router = useRouter();
  const { cart, updateQty, removeFromCart, clearCart, locationPincode, toast } = useApp();
  const [orderType, setOrderType] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [pricing, setPricing] = useState<ServerPricing | null>(null);
  const [loading, setLoading] = useState(false);

  const recalc = useCallback(async () => {
    if (cart.length === 0) {
      setPricing(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/cart/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((i) => ({
            menuItemId: i.menuItemId,
            variationId: i.variationId,
            quantity: i.quantity,
            addonIds: i.addonIds,
            spiceLevel: i.spiceLevel,
            instructions: i.instructions,
          })),
          orderType,
          couponCode: appliedCoupon || null,
          pincode: orderType === "DELIVERY" ? locationPincode : null,
        }),
      });
      const data = await res.json();
      setPricing(data);
    } finally {
      setLoading(false);
    }
  }, [cart, orderType, appliedCoupon, locationPincode]);

  useEffect(() => {
    recalc();
  }, [recalc]);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setAppliedCoupon(code);
  };

  if (cart.length === 0) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#16161c] border border-white/10 text-[#c9a255]">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h1 className="font-display text-3xl font-bold">Your cart is empty</h1>
          <p className="mt-2 text-sm text-[#a8a298]">
            Discover our slow-cooked Hyderabadi dum biryanis, smoky starters & combos.
          </p>
          <Link href="/menu" className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#e06120] px-7 py-3 text-sm font-bold text-white hover:bg-[#f0732d]">
            Explore Menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">Your Cart</h1>
            <p className="mt-1 text-xs text-[#a8a298]">
              Prices, coupons, taxes, and delivery fees are authoritatively calculated on the server.
            </p>
          </div>
          <button
            onClick={() => {
              clearCart();
              toast("Cart cleared", "info");
            }}
            className="text-xs font-semibold text-rose-400 hover:underline"
          >
            Clear Cart
          </button>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Items List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-flex rounded-xl border border-white/10 bg-[#15151a] p-1">
              {(["DELIVERY", "PICKUP"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setOrderType(t)}
                  className={`rounded-lg px-5 py-2 text-xs font-bold transition ${
                    orderType === t ? "bg-[#e06120] text-white" : "text-[#a8a298] hover:text-white"
                  }`}
                >
                  {t === "DELIVERY" ? "Home Delivery" : "Self Pickup"}
                </button>
              ))}
            </div>

            {cart.map((item) => {
              const addonsSum = item.addons.reduce((s, a) => s + a.price, 0);
              return (
                <div
                  key={item.key}
                  className="flex gap-4 rounded-2xl border border-white/8 bg-[#15151a] p-4"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sanitizeImageUrl(item.imageUrl)}
                    alt={item.name}
                    className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-xl object-cover"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <VegMark isVeg={item.isVeg} />
                          <h3 className="font-display text-base font-bold text-[#f7f3eb] line-clamp-1">
                            {item.name}
                          </h3>
                        </div>
                        <div className="mt-0.5 text-xs text-[#a8a298]">
                          {item.variationName && <span>{item.variationName} • </span>}
                          {item.spiceLevel && <span>{item.spiceLevel}</span>}
                        </div>
                        {item.addons.length > 0 && (
                          <div className="mt-1 text-[11px] text-[#c9a255]">
                            + {item.addons.map((a) => a.name).join(", ")}
                          </div>
                        )}
                        {item.instructions && (
                          <div className="mt-1 text-[11px] italic text-[#787268]">
                            Note: {item.instructions}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => removeFromCart(item.key)}
                        className="text-[#787268] hover:text-rose-400"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center rounded-lg border border-white/10 bg-[#0d0d11]">
                        <button onClick={() => updateQty(item.key, -1)} className="px-3 py-1 text-sm font-bold">−</button>
                        <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button onClick={() => updateQty(item.key, 1)} className="px-3 py-1 text-sm font-bold">+</button>
                      </div>
                      <span className="font-bold text-[#f7f3eb]">
                        {formatINR((item.unitPrice + addonsSum) * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Sidebar */}
          <div className="space-y-4">
            {/* Coupon Box */}
            <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e3c278]">
                <Tag className="h-3.5 w-3.5" /> Apply Coupon Code
              </div>
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="WELCOME150 / BIRYANI20"
                  className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs text-[#f7f3eb] uppercase focus:border-[#e06120] focus:outline-none"
                />
                <button
                  onClick={applyCoupon}
                  className="rounded-xl bg-[#c9a255] px-4 py-2 text-xs font-bold text-[#0c0c0e] hover:bg-[#e3c278]"
                >
                  Apply
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {["WELCOME150", "BIRYANI20", "FREEDEL", "FEAST15"].map((code) => (
                  <button
                    key={code}
                    onClick={() => {
                      setCouponInput(code);
                      setAppliedCoupon(code);
                    }}
                    className="rounded-md border border-dashed border-[#c9a255]/40 px-2 py-0.5 text-[10px] font-semibold text-[#e3c278]"
                  >
                    {code}
                  </button>
                ))}
              </div>
              {pricing?.coupon && (
                <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {pricing.coupon.code} applied!
                  </span>
                  <button onClick={() => { setAppliedCoupon(""); setCouponInput(""); }} className="underline text-[10px]">
                    Remove
                  </button>
                </div>
              )}
              {pricing?.couponError && (
                <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {pricing.couponError}
                </div>
              )}
            </div>

            {/* Bill Breakdown */}
            <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3">
              <h2 className="font-display text-lg font-bold">Order Summary</h2>
              {loading || !pricing ? (
                <div className="space-y-2 py-4">
                  <div className="h-4 skeleton rounded" />
                  <div className="h-4 skeleton rounded w-3/4" />
                  <div className="h-6 skeleton rounded" />
                </div>
              ) : (
                <>
                  <div className="space-y-2 text-sm text-[#d5cfc4]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatINR(pricing.subtotal)}</span>
                    </div>
                    {pricing.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-400">
                        <span>Discount ({pricing.coupon?.code})</span>
                        <span>−{formatINR(pricing.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Delivery Fee {orderType === "DELIVERY" && pricing.deliveryCheck?.areaName ? `(${pricing.deliveryCheck.areaName})` : ""}</span>
                      <span>{pricing.deliveryFee === 0 ? <strong className="text-emerald-400">FREE</strong> : formatINR(pricing.deliveryFee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Packaging Fee</span>
                      <span>{formatINR(pricing.packagingFee)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST ({pricing.taxPct}%)</span>
                      <span>{formatINR(pricing.taxAmount)}</span>
                    </div>
                  </div>
                  <div className="border-t border-white/10 pt-3 flex justify-between text-lg font-bold">
                    <span>Grand Total</span>
                    <span className="text-[#e3c278]">{formatINR(pricing.grandTotal)}</span>
                  </div>
                  <div className="text-[11px] text-[#a8a298] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#c9a255]" />
                    Est. {orderType === "DELIVERY" ? "delivery" : "pickup"} time: ~{pricing.estimatedDeliveryMins} mins
                  </div>

                  {pricing.errors.length > 0 && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 space-y-1">
                      {pricing.errors.map((err, i) => (
                        <div key={i} className="flex items-start gap-1.5">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" /> {err}
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => {
                      const params = new URLSearchParams();
                      params.set("type", orderType);
                      if (pricing.coupon?.code) params.set("coupon", pricing.coupon.code);
                      router.push(`/checkout?${params.toString()}`);
                    }}
                    disabled={pricing.errors.length > 0}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#e06120] py-3.5 text-sm font-bold text-white shadow-lg shadow-[#e06120]/25 hover:bg-[#f0732d] disabled:opacity-50"
                  >
                    Proceed to Checkout <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}
