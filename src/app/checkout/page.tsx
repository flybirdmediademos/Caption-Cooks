"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MapPin, CreditCard, Banknote, ShieldCheck, AlertCircle, Plus, CheckCircle2 } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { useApp } from "@/components/providers";
import { formatINR } from "@/lib/utils";

interface Address {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  doorNo: string;
  street: string;
  area: string;
  pincode: string;
  isDefault: boolean;
}

function CheckoutContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, authLoading, cart, clearCart, toast, locationPincode } = useApp();

  const [orderType, setOrderType] = useState<"DELIVERY" | "PICKUP">(
    sp.get("type") === "PICKUP" ? "PICKUP" : "DELIVERY"
  );
  const [couponCode, setCouponCode] = useState(sp.get("coupon") || "");
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [showNewAddr, setShowNewAddr] = useState(false);

  const [newAddr, setNewAddr] = useState({
    label: "Home",
    recipient: "",
    phone: "",
    doorNo: "",
    street: "",
    area: "Hanamkonda",
    landmark: "",
    pincode: locationPincode || "506001",
  });

  const [paymentMethod, setPaymentMethod] = useState<"ONLINE" | "COD">("ONLINE");
  const [paymentSubMethod, setPaymentSubMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [customerNote, setCustomerNote] = useState("");
  const [pricing, setPricing] = useState<{
    subtotal: number;
    discountAmount: number;
    deliveryFee: number;
    packagingFee: number;
    taxAmount: number;
    taxPct: number;
    grandTotal: number;
    estimatedDeliveryMins: number;
    errors: string[];
    couponError: string | null;
    coupon: { code: string } | null;
  } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [idempotencyKey] = useState(() => `cc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`);

  const loadAddresses = useCallback(async () => {
    if (!user) return;
    const res = await fetch("/api/addresses");
    if (res.ok) {
      const data = await res.json();
      setAddresses(data.addresses || []);
      const def = data.addresses?.find((a: Address) => a.isDefault) || data.addresses?.[0];
      if (def) setSelectedAddressId(def.id);
      else setShowNewAddr(true);
    }
  }, [user]);

  useEffect(() => {
    loadAddresses();
  }, [loadAddresses]);

  useEffect(() => {
    if (user && !newAddr.recipient) {
      setNewAddr((p) => ({ ...p, recipient: user.name, phone: user.phone || "9000000000" }));
    }
  }, [user, newAddr.recipient]);

  const recalc = useCallback(async () => {
    if (cart.length === 0) return;
    const activeAddr = addresses.find((a) => a.id === selectedAddressId);
    const pin = orderType === "DELIVERY" ? (showNewAddr ? newAddr.pincode : activeAddr?.pincode || locationPincode) : null;
    const area = orderType === "DELIVERY" ? (showNewAddr ? newAddr.area : activeAddr?.area) : null;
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
        couponCode: couponCode || null,
        pincode: pin,
        area,
      }),
    });
    setPricing(await res.json());
  }, [cart, orderType, couponCode, addresses, selectedAddressId, showNewAddr, newAddr.pincode, newAddr.area, locationPincode]);

  useEffect(() => {
    recalc();
  }, [recalc]);

  const handleSaveAddress = async () => {
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newAddr, isDefault: addresses.length === 0 }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Invalid address", "error");
      return;
    }
    toast("Address saved", "success");
    setAddresses((prev) => [data.address, ...prev]);
    setSelectedAddressId(data.address.id);
    setShowNewAddr(false);
  };

  const handlePlaceOrder = async () => {
    if (!user) {
      router.push("/login?next=/checkout");
      return;
    }
    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          items: cart.map((i) => ({
            menuItemId: i.menuItemId,
            variationId: i.variationId,
            quantity: i.quantity,
            addonIds: i.addonIds,
            spiceLevel: i.spiceLevel,
            instructions: i.instructions,
          })),
          orderType,
          addressId: orderType === "DELIVERY" && !showNewAddr ? selectedAddressId : null,
          addressInline: orderType === "DELIVERY" && showNewAddr ? newAddr : null,
          couponCode: couponCode || null,
          paymentMethod,
          paymentSubMethod: paymentMethod === "ONLINE" ? paymentSubMethod : "COD",
          simulatePaymentFailure: paymentMethod === "ONLINE" && simulateFailure,
          customerNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Order could not be placed.", "error");
        return;
      }
      clearCart();
      toast(`Order ${data.order.orderNumber} confirmed!`, "success");
      router.push(`/order-confirmation/${data.order.orderNumber}`);
    } catch {
      toast("Network error while placing order.", "error");
    } finally {
      setPlacing(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-lg px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-bold">Sign in to Checkout</h1>
          <p className="mt-2 text-sm text-[#a8a298]">
            Create an account or use our 1-click Demo Customer login to complete your order.
          </p>
          <Link href="/login" className="mt-6 inline-block rounded-full bg-[#e06120] px-8 py-3 text-sm font-bold text-white">
            Sign In / Demo Login
          </Link>
        </div>
      </StorefrontShell>
    );
  }

  if (cart.length === 0) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-lg px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-bold">Cart is empty</h1>
          <Link href="/menu" className="mt-5 inline-block rounded-full bg-[#e06120] px-7 py-3 text-sm font-bold text-white">
            Browse Menu
          </Link>
        </div>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="font-display text-3xl font-bold mb-8">Checkout</h1>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Fulfillment Type */}
            <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
              <h2 className="font-display text-lg font-bold mb-3">1. Delivery Option</h2>
              <div className="flex gap-3">
                {(["DELIVERY", "PICKUP"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setOrderType(t)}
                    className={`flex-1 rounded-xl border py-3 text-sm font-bold transition ${
                      orderType === t
                        ? "border-[#e06120] bg-[#e06120]/15 text-[#f7f3eb]"
                        : "border-white/10 bg-[#0d0d11] text-[#a8a298]"
                    }`}
                  >
                    {t === "DELIVERY" ? "Home Delivery (Warangal)" : "Store Pickup"}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Delivery Address */}
            {orderType === "DELIVERY" && (
              <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#e06120]" /> 2. Delivery Address
                  </h2>
                  <button
                    onClick={() => setShowNewAddr(!showNewAddr)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#e3c278] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> {showNewAddr ? "Use Saved" : "New Address"}
                  </button>
                </div>

                {!showNewAddr && addresses.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <label
                        key={a.id}
                        className={`cursor-pointer rounded-xl border p-4 text-xs transition ${
                          selectedAddressId === a.id
                            ? "border-[#e06120] bg-[#e06120]/10"
                            : "border-white/10 bg-[#0d0d11]"
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold text-[#f7f3eb] mb-1">
                          <span className="flex items-center gap-2">
                            <input
                              type="radio"
                              checked={selectedAddressId === a.id}
                              onChange={() => setSelectedAddressId(a.id)}
                              className="accent-[#e06120]"
                            />
                            {a.label}
                          </span>
                          <span className="text-[#c9a255]">{a.pincode}</span>
                        </div>
                        <p className="text-[#a8a298] leading-relaxed pl-5">
                          {a.doorNo}, {a.street}, {a.area}, Warangal
                        </p>
                      </label>
                    ))}
                  </div>
                )}

                {showNewAddr && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input value={newAddr.recipient} onChange={(e) => setNewAddr({ ...newAddr, recipient: e.target.value })} placeholder="Recipient Name" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <input value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} placeholder="Mobile Number" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <input value={newAddr.doorNo} onChange={(e) => setNewAddr({ ...newAddr, doorNo: e.target.value })} placeholder="Door / Flat No." className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <input value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} placeholder="Street / Colony" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <input value={newAddr.area} onChange={(e) => setNewAddr({ ...newAddr, area: e.target.value })} placeholder="Area (e.g. Hanamkonda)" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <input value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} placeholder="Pincode (506001)" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm" />
                    <button type="button" onClick={handleSaveAddress} className="sm:col-span-2 rounded-xl border border-[#c9a255]/40 bg-[#c9a255]/10 py-2 text-xs font-bold text-[#e3c278] hover:bg-[#c9a255]/20">
                      Save Address to Account
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 3. Payment Method */}
            <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">3. Payment Method</h2>
                <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  TEST / DEMO MODE
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className={`cursor-pointer rounded-xl border p-4 transition ${paymentMethod === "ONLINE" ? "border-[#e06120] bg-[#e06120]/10" : "border-white/10 bg-[#0d0d11]"}`}>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <input type="radio" checked={paymentMethod === "ONLINE"} onChange={() => setPaymentMethod("ONLINE")} className="accent-[#e06120]" />
                    <CreditCard className="h-4 w-4 text-[#e3c278]" /> Online Payment
                  </div>
                  <p className="mt-1 pl-6 text-xs text-[#a8a298]">Razorpay-compatible Test Mode (UPI / Card / Netbanking)</p>
                </label>

                <label className={`cursor-pointer rounded-xl border p-4 transition ${paymentMethod === "COD" ? "border-[#e06120] bg-[#e06120]/10" : "border-white/10 bg-[#0d0d11]"}`}>
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <input type="radio" checked={paymentMethod === "COD"} onChange={() => setPaymentMethod("COD")} className="accent-[#e06120]" />
                    <Banknote className="h-4 w-4 text-emerald-400" /> Cash on Delivery
                  </div>
                  <p className="mt-1 pl-6 text-xs text-[#a8a298]">Pay with cash or UPI upon delivery</p>
                </label>
              </div>

              {paymentMethod === "ONLINE" && (
                <div className="rounded-xl border border-white/8 bg-[#0d0d11] p-4 space-y-3">
                  <div className="flex gap-2">
                    {(["UPI", "CARD", "NETBANKING"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentSubMethod(m)}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                          paymentSubMethod === m ? "border-[#c9a255] bg-[#c9a255]/20 text-[#e3c278]" : "border-white/10 text-[#a8a298]"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#a8a298] cursor-pointer">
                    <input type="checkbox" checked={simulateFailure} onChange={(e) => setSimulateFailure(e.target.checked)} className="accent-rose-500" />
                    Simulate payment failure (for QA / testing)
                  </label>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#a8a298]">Order Note (Optional)</label>
                <input
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="Ring bell twice, call at gate..."
                  className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-2.5 text-sm focus:border-[#e06120] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Right Order Summary */}
          <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 h-fit space-y-4">
            <h2 className="font-display text-lg font-bold">Final Summary</h2>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1 text-xs">
              {cart.map((i) => (
                <div key={i.key} className="flex justify-between gap-2 text-[#d5cfc4]">
                  <span>{i.quantity}× {i.name}{i.variationName ? ` (${i.variationName})` : ""}</span>
                  <span className="shrink-0 font-semibold">{formatINR((i.unitPrice + i.addons.reduce((a, b) => a + b.price, 0)) * i.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code"
                className="flex-1 rounded-lg border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs uppercase"
              />
              <button onClick={recalc} className="rounded-lg border border-[#c9a255]/40 px-3 py-2 text-xs font-bold text-[#e3c278]">
                Apply
              </button>
            </div>

            {pricing && (
              <>
                <div className="space-y-1.5 border-t border-white/10 pt-3 text-sm">
                  <div className="flex justify-between text-[#a8a298]"><span>Subtotal</span><span>{formatINR(pricing.subtotal)}</span></div>
                  {pricing.discountAmount > 0 && <div className="flex justify-between text-emerald-400"><span>Discount</span><span>−{formatINR(pricing.discountAmount)}</span></div>}
                  <div className="flex justify-between text-[#a8a298]"><span>Delivery</span><span>{pricing.deliveryFee === 0 ? "FREE" : formatINR(pricing.deliveryFee)}</span></div>
                  <div className="flex justify-between text-[#a8a298]"><span>Packaging</span><span>{formatINR(pricing.packagingFee)}</span></div>
                  <div className="flex justify-between text-[#a8a298]"><span>GST ({pricing.taxPct}%)</span><span>{formatINR(pricing.taxAmount)}</span></div>
                  <div className="flex justify-between border-t border-white/10 pt-2.5 text-lg font-bold">
                    <span>Payable</span>
                    <span className="text-[#e3c278]">{formatINR(pricing.grandTotal)}</span>
                  </div>
                </div>

                {pricing.coupon && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Coupon {pricing.coupon.code} applied
                  </div>
                )}

                {pricing.errors.length > 0 && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 space-y-1">
                    {pricing.errors.map((e, i) => (
                      <div key={i} className="flex items-start gap-1.5"><AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />{e}</div>
                    ))}
                  </div>
                )}

                <button
                  onClick={handlePlaceOrder}
                  disabled={placing || pricing.errors.length > 0}
                  className="w-full rounded-xl bg-[#e06120] py-3.5 text-sm font-bold text-white shadow-xl shadow-[#e06120]/25 hover:bg-[#f0732d] disabled:opacity-50"
                >
                  {placing ? "Placing Order..." : `Place Order • ${formatINR(pricing.grandTotal)}`}
                </button>
              </>
            )}

            <div className="flex items-center gap-1.5 text-[11px] text-[#787268] justify-center">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Server-verified totals & duplicate-safe checkout
            </div>
          </div>
        </div>
      </div>
    </StorefrontShell>
  );
}

export default function CheckoutPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="p-12 text-center text-[#a8a298]">Loading checkout...</div>}>
        <CheckoutContent />
      </Suspense>
    </StorefrontShell>
  );
}
