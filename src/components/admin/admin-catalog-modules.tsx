"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Check, X, Package, Star, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers";
import { VegMark } from "@/components/food-card";
import { formatINR } from "@/lib/utils";

export function AdminMenuModule({ mode }: { mode: "menu" | "inventory" }) {
  const { toast } = useApp();
  const [items, setItems] = useState<{
    id: string; name: string; isVeg: boolean; regularPrice: number; discountedPrice: number | null;
    isAvailable: boolean; stockCount: number | null; prepTimeMinutes: number; isBestseller: boolean;
    isChefSpecial: boolean; category: { id: string; name: string };
  }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", categoryId: "", regularPrice: "249", discountedPrice: "", isVeg: false, description: "", prepTimeMinutes: "20" });

  const load = useCallback(async () => {
    const [mRes, cRes] = await Promise.all([fetch("/api/admin/menu"), fetch("/api/admin/categories")]);
    if (mRes.ok) setItems((await mRes.json()).items || []);
    if (cRes.ok) {
      const cats = (await cRes.json()).categories || [];
      setCategories(cats);
      if (cats[0] && !form.categoryId) setForm((p) => ({ ...p, categoryId: cats[0].id }));
    }
  }, [form.categoryId]);

  useEffect(() => { load(); }, [load]);

  const toggleField = async (id: string, field: string, value: unknown) => {
    const res = await fetch("/api/admin/menu", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, [field]: value }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      toast("Dish updated", "success");
      load();
    } else {
      toast(d.error || "Update failed", "error");
    }
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/menu", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      toast("Menu item created!", "success");
      setShowAdd(false);
      setForm({ name: "", categoryId: categories[0]?.id || "", regularPrice: "249", discountedPrice: "", isVeg: false, description: "", prepTimeMinutes: "20" });
      load();
    } else toast("Failed to create item", "error");
  };

  const deleteItem = async (id: string) => {
    const res = await fetch(`/api/admin/menu?id=${id}`, { method: "DELETE" });
    if (res.ok) { toast("Item deleted", "info"); load(); }
  };

  const filtered = items.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()) || i.category.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">{mode === "inventory" ? "Inventory & Availability" : "Food Menu Management"}</h2>
          <p className="text-xs text-[#a8a298]">{items.length} dishes across {categories.length} categories</p>
        </div>
        <div className="flex gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dish..." className="rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2 text-xs" />
          {mode === "menu" && (
            <button onClick={() => setShowAdd(!showAdd)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#e06120] px-4 py-2 text-xs font-bold text-white">
              <Plus className="h-3.5 w-3.5" /> Add Dish
            </button>
          )}
        </div>
      </div>

      {showAdd && (
        <form onSubmit={createItem} className="rounded-2xl border border-[#c9a255]/30 bg-[#15151a] p-5 grid gap-3 sm:grid-cols-3">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Dish Name" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input required type="number" value={form.regularPrice} onChange={(e) => setForm({ ...form, regularPrice: e.target.value })} placeholder="Regular Price ₹" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input type="number" value={form.discountedPrice} onChange={(e) => setForm({ ...form, discountedPrice: e.target.value })} placeholder="Discounted Price ₹" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <label className="flex items-center gap-2 text-xs px-2">
            <input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} className="accent-emerald-500" /> Vegetarian
          </label>
          <button type="submit" className="sm:col-span-3 rounded-xl bg-[#e06120] py-2.5 text-xs font-bold text-white">Save New Menu Item</button>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-white/8 bg-[#15151a]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/8 bg-[#101014] text-[#a8a298]">
            <tr>
              <th className="p-3.5">Dish</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Price</th>
              {mode === "inventory" && <th className="p-3.5">Stock Qty</th>}
              <th className="p-3.5">Available</th>
              <th className="p-3.5">Badges</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-white/[0.02]">
                <td className="p-3.5 font-semibold text-[#f7f3eb]">
                  <div className="flex items-center gap-2"><VegMark isVeg={item.isVeg} /> {item.name}</div>
                </td>
                <td className="p-3.5 text-[#a8a298]">{item.category.name}</td>
                <td className="p-3.5">
                  <span className="font-bold text-[#e3c278]">{formatINR(item.discountedPrice ?? item.regularPrice)}</span>
                  {item.discountedPrice && <span className="ml-1.5 text-[#787268] line-through">{formatINR(item.regularPrice)}</span>}
                </td>
                {mode === "inventory" && (
                  <td className="p-3.5">
                    <div className="flex items-center gap-1.5">
                      <Package className="h-3.5 w-3.5 text-[#787268]" />
                      <input
                        type="number"
                        min={0}
                        step={1}
                        key={`${item.id}-${item.stockCount ?? "inf"}`}
                        defaultValue={item.stockCount ?? ""}
                        placeholder="∞"
                        onBlur={(e) => {
                          const raw = e.target.value.trim();
                          if (raw === "") {
                            if (item.stockCount !== null) toggleField(item.id, "stockCount", null);
                            return;
                          }
                          const val = Math.floor(Number(raw));
                          if (!Number.isFinite(val) || val < 0) {
                            toast("Stock count cannot be negative (minimum 0).", "error");
                            e.target.value = item.stockCount === null ? "" : String(item.stockCount);
                            return;
                          }
                          if (val !== item.stockCount) toggleField(item.id, "stockCount", val);
                        }}
                        className="w-20 rounded-lg border border-white/10 bg-[#0d0d11] px-2 py-1 text-xs focus:border-[#e06120] focus:outline-none"
                      />
                    </div>
                  </td>
                )}
                <td className="p-3.5">
                  <button
                    onClick={() => toggleField(item.id, "isAvailable", !item.isAvailable)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${item.isAvailable ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}
                  >
                    {item.isAvailable ? "In Stock" : "Sold Out"}
                  </button>
                </td>
                <td className="p-3.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleField(item.id, "isBestseller", !item.isBestseller)}
                      title="Toggle Bestseller badge on storefront"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition whitespace-nowrap ${
                        item.isBestseller
                          ? "bg-[#e06120] text-white shadow shadow-[#e06120]/30"
                          : "bg-white/5 text-[#787268] hover:text-[#d5cfc4]"
                      }`}
                    >
                      <Star className={`h-3 w-3 ${item.isBestseller ? "fill-white" : ""}`} />
                      Bestseller
                    </button>
                    <button
                      onClick={() => toggleField(item.id, "isChefSpecial", !item.isChefSpecial)}
                      title="Toggle Chef's Special badge on storefront"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold transition whitespace-nowrap ${
                        item.isChefSpecial
                          ? "bg-[#c9a255] text-[#0c0c0e] shadow shadow-[#c9a255]/25"
                          : "bg-white/5 text-[#787268] hover:text-[#d5cfc4]"
                      }`}
                    >
                      <Sparkles className="h-3 w-3" />
                      Chef&apos;s Special
                    </button>
                  </div>
                </td>
                <td className="p-3.5 text-right">
                  <button onClick={() => deleteItem(item.id)} className="text-[#787268] hover:text-rose-400">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminCategoriesAddonsModule() {
  const { toast } = useApp();
  const [cats, setCats] = useState<{ id: string; name: string; isActive: boolean; _count?: { items: number } }[]>([]);
  const [addons, setAddons] = useState<{ id: string; name: string; category: string; price: number; isAvailable: boolean }[]>([]);
  const [catName, setCatName] = useState("");
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("40");

  const load = useCallback(async () => {
    const [c, a] = await Promise.all([fetch("/api/admin/categories"), fetch("/api/admin/addons")]);
    if (c.ok) setCats((await c.json()).categories || []);
    if (a.ok) setAddons((await a.json()).addons || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const addCat = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: catName }) });
    if (res.ok) { setCatName(""); toast("Category added", "success"); load(); }
  };

  const addAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/addons", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: addonName, price: Number(addonPrice) }) });
    if (res.ok) { setAddonName(""); toast("Add-on added", "success"); load(); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Food Categories</h2>
        <form onSubmit={addCat} className="flex gap-2">
          <input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="New Category Name" className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <button className="rounded-xl bg-[#e06120] px-4 py-2 text-xs font-bold text-white">Add</button>
        </form>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {cats.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-xl border border-white/6 bg-[#0d0d11] px-3.5 py-2.5 text-xs">
              <div><strong className="text-[#f7f3eb]">{c.name}</strong> <span className="text-[#787268]">({c._count?.items || 0} items)</span></div>
              <button
                onClick={async () => {
                  await fetch("/api/admin/categories", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, isActive: !c.isActive }) });
                  load();
                }}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${c.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}
              >
                {c.isActive ? "Active" : "Hidden"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Food Add-ons & Extras</h2>
        <form onSubmit={addAddon} className="flex gap-2">
          <input required value={addonName} onChange={(e) => setAddonName(e.target.value)} placeholder="Add-on Name" className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input required type="number" value={addonPrice} onChange={(e) => setAddonPrice(e.target.value)} placeholder="₹" className="w-20 rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <button className="rounded-xl bg-[#e06120] px-4 py-2 text-xs font-bold text-white">Add</button>
        </form>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {addons.map((a) => (
            <div key={a.id} className="flex items-center justify-between rounded-xl border border-white/6 bg-[#0d0d11] px-3.5 py-2.5 text-xs">
              <div><strong className="text-[#f7f3eb]">{a.name}</strong> <span className="text-[#e3c278] ml-1">{formatINR(a.price)}</span></div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    await fetch("/api/admin/addons", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: a.id, isAvailable: !a.isAvailable }) });
                    load();
                  }}
                  className={a.isAvailable ? "text-emerald-400" : "text-rose-400"}
                >
                  {a.isAvailable ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                </button>
                <button
                  onClick={async () => { await fetch(`/api/admin/addons?id=${a.id}`, { method: "DELETE" }); load(); }}
                  className="text-[#787268] hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminCouponsPromosModule() {
  const { toast } = useApp();
  const [coupons, setCoupons] = useState<{ id: string; code: string; title: string; discountType: string; discountValue: number; minOrderValue: number; usedCount: number; isActive: boolean }[]>([]);
  const [banners, setBanners] = useState<{ id: string; title: string; placement: string; isActive: boolean }[]>([]);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState("FLAT");
  const [discountValue, setDiscountValue] = useState("100");
  const [minOrderValue, setMinOrderValue] = useState("399");
  const [bannerTitle, setBannerTitle] = useState("");

  const load = useCallback(async () => {
    const [cRes, pRes] = await Promise.all([fetch("/api/admin/coupons"), fetch("/api/admin/promotions")]);
    if (cRes.ok) setCoupons((await cRes.json()).coupons || []);
    if (pRes.ok) setBanners((await pRes.json()).banners || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, title, discountType, discountValue: Number(discountValue), minOrderValue: Number(minOrderValue) }),
    });
    if (res.ok) { toast("Coupon created!", "success"); setCode(""); setTitle(""); load(); }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Discount Coupons</h2>
        <form onSubmit={createCoupon} className="grid gap-2.5 sm:grid-cols-6">
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODE" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs uppercase" />
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs sm:col-span-2" />
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs">
            <option value="FLAT">FLAT ₹</option>
            <option value="PERCENT">PERCENT %</option>
            <option value="FREE_DELIVERY">FREE DELIVERY</option>
            <option value="BOGO">BOGO</option>
          </select>
          <input type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} placeholder="Value" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <input type="number" value={minOrderValue} onChange={(e) => setMinOrderValue(e.target.value)} placeholder="Min ₹" className="rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <button className="sm:col-span-6 rounded-xl bg-[#e06120] py-2 text-xs font-bold text-white">Create Coupon</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/8 text-[#a8a298]">
              <tr><th className="p-2.5">Code</th><th className="p-2.5">Title</th><th className="p-2.5">Type</th><th className="p-2.5">Min Order</th><th className="p-2.5">Used</th><th className="p-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="p-2.5 font-bold text-[#e3c278]">{c.code}</td>
                  <td className="p-2.5">{c.title}</td>
                  <td className="p-2.5">{c.discountType} ({c.discountValue})</td>
                  <td className="p-2.5">₹{c.minOrderValue}</td>
                  <td className="p-2.5">{c.usedCount}</td>
                  <td className="p-2.5">
                    <button
                      onClick={async () => {
                        await fetch("/api/admin/coupons", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, isActive: !c.isActive }) });
                        load();
                      }}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${c.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-600/20 text-zinc-400"}`}
                    >
                      {c.isActive ? "Active" : "Disabled"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-white/8 bg-[#15151a] p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Homepage Banners</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/admin/promotions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "BANNER", title: bannerTitle, placement: "PROMO" }) });
            setBannerTitle("");
            toast("Banner created", "success");
            load();
          }}
          className="flex gap-2"
        >
          <input required value={bannerTitle} onChange={(e) => setBannerTitle(e.target.value)} placeholder="New promo banner headline..." className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-3 py-2 text-xs" />
          <button className="rounded-xl bg-[#c9a255] px-4 py-2 text-xs font-bold text-[#0c0c0e]">Add Banner</button>
        </form>
        <div className="space-y-2">
          {banners.map((b) => (
            <div key={b.id} className="flex items-center justify-between rounded-xl border border-white/6 bg-[#0d0d11] p-3 text-xs">
              <div><strong className="text-[#f7f3eb]">{b.title}</strong> <span className="ml-2 text-[#787268]">[{b.placement}]</span></div>
              <button
                onClick={async () => {
                  await fetch("/api/admin/promotions", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "BANNER", id: b.id, isActive: !b.isActive }) });
                  load();
                }}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${b.isActive ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-600/20 text-zinc-400"}`}
              >
                {b.isActive ? "Live" : "Hidden"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
