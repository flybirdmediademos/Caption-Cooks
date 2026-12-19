"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ClipboardList,
  MapPin,
  Heart,
  Tag,
  User,
  LogOut,
  FileText,
  RotateCcw,
  Trash2,
  Plus,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { FoodCard, type CatalogItem } from "@/components/food-card";
import { useApp } from "@/components/providers";
import { formatDateTimeIST, formatINR, ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from "@/lib/utils";

interface AccountOrder {
  id: string;
  orderNumber: string;
  status: string;
  grandTotal: number;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  items: { id: string; menuItemId: string | null; itemName: string; isVeg: boolean; unitPrice: number; quantity: number }[];
}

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

function AccountContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const { user, authLoading, logout, addToCart, toast, refreshAuth } = useApp();
  const [tab, setTab] = useState(sp.get("tab") || "orders");
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [favourites, setFavourites] = useState<CatalogItem[]>([]);
  const [coupons, setCoupons] = useState<{ id: string; code: string; title: string; minOrderValue: number }[]>([]);
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [newAddr, setNewAddr] = useState({ label: "Home", recipient: "", phone: "", doorNo: "", street: "", area: "Hanamkonda", pincode: "506001" });

  const loadAll = useCallback(async () => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || "");
    const [oRes, aRes, fRes, cRes] = await Promise.all([
      fetch("/api/orders"),
      fetch("/api/addresses"),
      fetch("/api/favourites"),
      fetch("/api/catalog"),
    ]);
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (aRes.ok) setAddresses((await aRes.json()).addresses || []);
    if (fRes.ok) setFavourites((await fRes.json()).favourites || []);
    if (cRes.ok) setCoupons((await cRes.json()).coupons || []);
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-3xl font-bold">My Account</h1>
        <p className="mt-2 text-sm text-[#a8a298]">Sign in to view orders, saved addresses & favourites.</p>
        <Link href="/login" className="mt-6 inline-block rounded-full bg-[#e06120] px-8 py-3 text-sm font-bold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const reorder = (order: AccountOrder) => {
    let added = 0;
    for (const i of order.items) {
      if (!i.menuItemId) continue;
      addToCart({
        menuItemId: i.menuItemId,
        slug: i.menuItemId,
        name: i.itemName,
        imageUrl: "/images/dishes/chicken-dum-biryani.jpg",
        isVeg: i.isVeg,
        unitPrice: i.unitPrice,
        addonIds: [],
        addons: [],
        quantity: i.quantity,
      });
      added++;
    }
    if (added > 0) router.push("/cart");
  };

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddr),
    });
    const d = await res.json();
    if (res.ok) {
      setAddresses((p) => [d.address, ...p]);
      setNewAddr({ label: "Home", recipient: "", phone: "", doorNo: "", street: "", area: "Hanamkonda", pincode: "506001" });
      toast("Address saved", "success");
    } else {
      toast(d.error || "Invalid address", "error");
    }
  };

  const deleteAddress = async (id: string) => {
    await fetch(`/api/addresses?id=${id}`, { method: "DELETE" });
    setAddresses((p) => p.filter((a) => a.id !== id));
    toast("Address removed", "info");
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: profileName, phone: profilePhone }),
    });
    if (res.ok) {
      await refreshAuth();
      toast("Profile updated", "success");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
            {user?.roleDisplayName || "Customer"}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold">{user?.name}</h1>
          <p className="text-xs text-[#a8a298]">{user?.email} • {user?.phone}</p>
        </div>
        <button
          onClick={async () => {
            await logout();
            router.push("/");
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-[#f7f3eb] hover:border-rose-500 hover:text-rose-400"
        >
          <LogOut className="h-4 w-4" /> Logout
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-8 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        {[
          { id: "orders", label: "My Orders", icon: ClipboardList },
          { id: "addresses", label: "Saved Addresses", icon: MapPin },
          { id: "favourites", label: "Favourites", icon: Heart },
          { id: "coupons", label: "Available Coupons", icon: Tag },
          { id: "profile", label: "Profile Settings", icon: User },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? "border-[#e06120] bg-[#e06120] text-white"
                  : "border-white/10 bg-[#15151a] text-[#d5cfc4]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-white/8 bg-[#15151a] p-12 text-center">
              <p className="text-sm text-[#a8a298]">You haven&apos;t placed any orders yet.</p>
              <Link href="/menu" className="mt-4 inline-block rounded-full bg-[#e06120] px-6 py-2.5 text-xs font-bold text-white">
                Order Your First Meal
              </Link>
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <div>
                    <span className="font-display text-lg font-bold">{o.orderNumber}</span>
                    <span className="ml-3 text-xs text-[#a8a298]">{formatDateTimeIST(o.createdAt)}</span>
                  </div>
                  <span className={`rounded-full border px-3 py-1 text-[11px] font-bold ${ORDER_STATUS_COLORS[o.status] || ""}`}>
                    {ORDER_STATUS_LABELS[o.status] || o.status}
                  </span>
                </div>
                <div className="mt-3 text-xs text-[#d5cfc4]">
                  {o.items.map((i) => `${i.quantity}× ${i.itemName}`).join(" • ")}
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-base font-bold text-[#e3c278]">
                    {formatINR(o.grandTotal)} <span className="text-xs font-normal text-[#787268]">({o.paymentMethod})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/track/${o.orderNumber}`} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold hover:border-[#c9a255]">
                      Track
                    </Link>
                    <a href={`/api/orders/${o.id}/invoice`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold hover:border-[#c9a255]">
                      <FileText className="h-3.5 w-3.5" /> Invoice
                    </a>
                    <button onClick={() => reorder(o)} className="inline-flex items-center gap-1 rounded-lg bg-[#e06120] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#f0732d]">
                      <RotateCcw className="h-3.5 w-3.5" /> Reorder
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "addresses" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a.id} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 flex justify-between gap-3">
                <div className="text-sm">
                  <div className="font-bold text-[#f7f3eb]">{a.label} — {a.recipient}</div>
                  <div className="text-xs text-[#a8a298] mt-1">
                    {a.doorNo}, {a.street}, {a.area}, Warangal - {a.pincode}
                  </div>
                  <div className="text-xs text-[#c9a255] mt-1">{a.phone}</div>
                </div>
                <button onClick={() => deleteAddress(a.id)} className="text-[#787268] hover:text-rose-400">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={saveAddress} className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-3 h-fit">
            <h3 className="font-display text-lg font-bold flex items-center gap-1.5"><Plus className="h-4 w-4 text-[#e06120]" /> Add New Address</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} placeholder="Label (Home/Work)" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
              <input required value={newAddr.recipient} onChange={(e) => setNewAddr({ ...newAddr, recipient: e.target.value })} placeholder="Recipient" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
              <input required value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} placeholder="Phone" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
              <input required value={newAddr.doorNo} onChange={(e) => setNewAddr({ ...newAddr, doorNo: e.target.value })} placeholder="Door No." className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
              <input required value={newAddr.street} onChange={(e) => setNewAddr({ ...newAddr, street: e.target.value })} placeholder="Street" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs col-span-2" />
              <input required value={newAddr.area} onChange={(e) => setNewAddr({ ...newAddr, area: e.target.value })} placeholder="Area (Hanamkonda)" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
              <input required value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} placeholder="Pincode" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full rounded-xl bg-[#e06120] py-2.5 text-xs font-bold text-white">Save Address</button>
          </form>
        </div>
      )}

      {tab === "favourites" && (
        favourites.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#15151a] p-12 text-center text-sm text-[#a8a298]">
            No favourites yet. Tap the heart icon on any dish in Explore Menu.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {favourites.map((item) => (
              <FoodCard key={item.id} item={item} favourited />
            ))}
          </div>
        )
      )}

      {tab === "coupons" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => (
            <div key={c.id} className="rounded-2xl border border-dashed border-[#c9a255]/45 bg-[#15151a] p-5">
              <div className="text-sm font-bold text-[#e3c278] tracking-widest">{c.code}</div>
              <div className="mt-1 font-semibold">{c.title}</div>
              <div className="text-xs text-[#a8a298] mt-1">Min order ₹{c.minOrderValue}</div>
            </div>
          ))}
        </div>
      )}

      {tab === "profile" && (
        <form onSubmit={saveProfile} className="max-w-md space-y-4 rounded-2xl border border-white/8 bg-[#15151a] p-6">
          <h3 className="font-display text-xl font-bold">Profile Details</h3>
          <input value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-2.5 text-sm" />
          <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} placeholder="Phone" className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-2.5 text-sm" />
          <button type="submit" className="rounded-xl bg-[#e06120] px-6 py-2.5 text-sm font-bold text-white">Save Changes</button>
        </form>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="p-12 text-center text-[#a8a298]">Loading account...</div>}>
        <AccountContent />
      </Suspense>
    </StorefrontShell>
  );
}
