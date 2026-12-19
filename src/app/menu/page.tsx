"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, UtensilsCrossed } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { FoodCard, type CatalogItem } from "@/components/food-card";
import { useApp } from "@/components/providers";
import { cn } from "@/lib/utils";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  _count?: { items: number };
}

function MenuContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user, toast } = useApp();

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const [activeCat, setActiveCat] = useState(sp.get("category") || "all");
  const [search, setSearch] = useState(sp.get("search") || "");
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [badgeFilter, setBadgeFilter] = useState(sp.get("badge") || "");
  const [sort, setSort] = useState("popular");

  useEffect(() => {
    setActiveCat(sp.get("category") || "all");
    setSearch(sp.get("search") || "");
    setBadgeFilter(sp.get("badge") || "");
  }, [sp]);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeCat && activeCat !== "all") params.set("category", activeCat);
      if (search.trim()) params.set("search", search.trim());
      if (vegFilter !== "all") params.set("veg", vegFilter);
      if (badgeFilter) params.set("badge", badgeFilter);
      if (sort !== "popular") params.set("sort", sort);

      const res = await fetch(`/api/catalog?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      setCategories(data.categories || []);
      setItems(data.items || []);
    } catch {
      toast("Failed to load menu", "error");
    } finally {
      setLoading(false);
    }
  }, [activeCat, search, vegFilter, badgeFilter, sort, toast]);

  useEffect(() => {
    const t = setTimeout(fetchCatalog, 180);
    return () => clearTimeout(t);
  }, [fetchCatalog]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/favourites")
      .then((r) => r.json())
      .then((d) => {
        if (d.favourites) setFavIds(new Set(d.favourites.map((f: CatalogItem) => f.id)));
      })
      .catch(() => {});
  }, [user]);

  const toggleFav = async (menuItemId: string) => {
    const res = await fetch("/api/favourites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId }),
    });
    const data = await res.json();
    if (res.ok) {
      setFavIds((prev) => {
        const next = new Set(prev);
        if (data.favourited) next.add(menuItemId);
        else next.delete(menuItemId);
        return next;
      });
      toast(data.favourited ? "Saved to favourites" : "Removed from favourites", "info");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
            Caption Cook • Warangal
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Explore Menu</h1>
          <p className="mt-1 text-sm text-[#a8a298]">
            {loading ? "Loading dishes..." : `${items.length} freshly prepared dishes available`}
          </p>
        </div>

        {/* Search + Sort */}
        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#787268]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search biryani, tandoori, naan..."
              className="w-full rounded-xl border border-white/10 bg-[#15151a] pl-10 pr-4 py-2.5 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#15151a] px-3.5 py-2.5 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
          >
            <option value="popular">Sort: Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="prep">Fastest Prep</option>
          </select>
        </div>
      </div>

      {/* Category Chips */}
      <div className="mb-5 flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        <button
          onClick={() => {
            setActiveCat("all");
            setBadgeFilter("");
            router.replace("/menu", { scroll: false });
          }}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition",
            activeCat === "all" && !badgeFilter
              ? "border-[#e06120] bg-[#e06120] text-white"
              : "border-white/10 bg-[#15151a] text-[#d5cfc4] hover:border-[#c9a255]/50"
          )}
        >
          All Dishes
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            onClick={() => {
              setActiveCat(c.slug);
              setBadgeFilter("");
              router.replace(`/menu?category=${c.slug}`, { scroll: false });
            }}
            className={cn(
              "shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition",
              activeCat === c.slug
                ? "border-[#e06120] bg-[#e06120] text-white"
                : "border-white/10 bg-[#15151a] text-[#d5cfc4] hover:border-[#c9a255]/50"
            )}
          >
            {c.name} {c._count ? `(${c._count.items})` : ""}
          </button>
        ))}
      </div>

      {/* Veg / Non-Veg / Badges Filters */}
      <div className="mb-8 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 text-[#787268] mr-1">
          <SlidersHorizontal className="h-3.5 w-3.5" /> Filter:
        </span>
        {(["all", "veg", "nonveg"] as const).map((v) => (
          <button
            key={v}
            onClick={() => setVegFilter(v)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 font-semibold transition",
              vegFilter === v
                ? v === "veg"
                  ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                  : v === "nonveg"
                  ? "border-rose-500 bg-rose-500/20 text-rose-300"
                  : "border-[#c9a255] bg-[#c9a255]/15 text-[#e3c278]"
                : "border-white/10 bg-[#15151a] text-[#a8a298]"
            )}
          >
            {v === "all" ? "All" : v === "veg" ? "Pure Veg" : "Non-Veg"}
          </button>
        ))}
        <button
          onClick={() => setBadgeFilter(badgeFilter === "bestseller" ? "" : "bestseller")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 font-semibold transition",
            badgeFilter === "bestseller"
              ? "border-[#e06120] bg-[#e06120]/20 text-[#f2853a]"
              : "border-white/10 bg-[#15151a] text-[#a8a298]"
          )}
        >
          Bestsellers
        </button>
        <button
          onClick={() => setBadgeFilter(badgeFilter === "chef" ? "" : "chef")}
          className={cn(
            "rounded-full border px-3.5 py-1.5 font-semibold transition",
            badgeFilter === "chef"
              ? "border-[#c9a255] bg-[#c9a255]/20 text-[#e3c278]"
              : "border-white/10 bg-[#15151a] text-[#a8a298]"
          )}
        >
          Chef&apos;s Special
        </button>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-80 rounded-2xl skeleton border border-white/5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-white/8 bg-[#141419] py-20 text-center">
          <UtensilsCrossed className="mx-auto h-10 w-10 text-[#787268]" />
          <h3 className="mt-4 font-display text-xl font-bold">No dishes matched</h3>
          <p className="mt-1 text-sm text-[#a8a298]">Try clearing your search or switching category filters.</p>
          <button
            onClick={() => {
              setActiveCat("all");
              setSearch("");
              setVegFilter("all");
              setBadgeFilter("");
            }}
            className="mt-5 rounded-full bg-[#e06120] px-6 py-2.5 text-sm font-bold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <FoodCard
              key={item.id}
              item={item}
              favourited={favIds.has(item.id)}
              onToggleFavourite={toggleFav}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MenuPage() {
  return (
    <StorefrontShell>
      <Suspense fallback={<div className="p-12 text-center text-[#a8a298]">Loading menu...</div>}>
        <MenuContent />
      </Suspense>
    </StorefrontShell>
  );
}
