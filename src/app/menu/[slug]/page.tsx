"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Star, Clock, Flame, Award, Sparkles, ShoppingBag } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { FoodCard, VegMark, type CatalogItem } from "@/components/food-card";
import { useApp } from "@/components/providers";
import { cn, formatINR, safeJsonParse, sanitizeImageUrl } from "@/lib/utils";

export default function FoodDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, toast } = useApp();
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [recommended, setRecommended] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedVarId, setSelectedVarId] = useState<string | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState("");
  const [instructions, setInstructions] = useState("");
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/menu/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.item) {
          setItem(d.item);
          setRecommended(d.recommended || []);
          const defVar = d.item.variations?.find((v: { isDefault?: boolean }) => v.isDefault) || d.item.variations?.[0];
          if (defVar) setSelectedVarId(defVar.id);
          const lvls = safeJsonParse<string[]>(d.item.spiceLevelsJson, []);
          if (lvls.length) setSpiceLevel(lvls[1] || lvls[0]);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <div className="h-96 rounded-3xl skeleton" />
        </div>
      </StorefrontShell>
    );
  }

  if (!item) {
    return (
      <StorefrontShell>
        <div className="mx-auto max-w-2xl px-4 py-24 text-center">
          <h1 className="font-display text-3xl font-bold">Dish not found</h1>
          <Link href="/menu" className="mt-5 inline-block rounded-full bg-[#e06120] px-6 py-2.5 text-sm font-bold text-white">
            Back to Menu
          </Link>
        </div>
      </StorefrontShell>
    );
  }

  const chosenVar = item.variations?.find((v) => v.id === selectedVarId) || null;
  const basePrice = chosenVar ? chosenVar.discountedPrice ?? chosenVar.price : item.discountedPrice ?? item.regularPrice;
  const addonItems = (item.addonLinks || []).filter((l) => selectedAddons.includes(l.addon.id)).map((l) => l.addon);
  const totalUnit = basePrice + addonItems.reduce((s, a) => s + a.price, 0);
  const spiceLevels = safeJsonParse<string[]>(item.spiceLevelsJson, []);

  const handleAdd = () => {
    if (!item.isAvailable) {
      toast("This item is currently unavailable.", "error");
      return;
    }
    addToCart({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      imageUrl: sanitizeImageUrl(item.imageUrl),
      isVeg: item.isVeg,
      variationId: chosenVar?.id ?? null,
      variationName: chosenVar?.name ?? null,
      unitPrice: basePrice,
      addonIds: selectedAddons,
      addons: addonItems.map((a) => ({ id: a.id, name: a.name, price: a.price })),
      spiceLevel: spiceLevel || null,
      instructions: instructions.trim() || null,
      quantity: qty,
    });
  };

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link href="/menu" className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#c9a255] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Explore Menu
        </Link>

        <div className="grid gap-10 lg:grid-cols-2">
          {/* Image */}
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#15151a] aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sanitizeImageUrl(item.imageUrl)}
              alt={item.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute left-4 top-4 flex gap-2">
              {item.isBestseller && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e06120] px-3 py-1 text-xs font-bold text-white">
                  <Award className="h-3.5 w-3.5" /> Bestseller
                </span>
              )}
              {item.isChefSpecial && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#c9a255] px-3 py-1 text-xs font-bold text-[#0c0c0e]">
                  <Sparkles className="h-3.5 w-3.5" /> Chef&apos;s Special
                </span>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2.5 text-xs">
                <VegMark isVeg={item.isVeg} />
                <span className="font-semibold uppercase tracking-wider text-[#c9a255]">
                  {item.category?.name}
                </span>
                <span className="text-[#787268]">•</span>
                <span className="flex items-center gap-1 text-[#e3c278] font-semibold">
                  <Star className="h-3.5 w-3.5 fill-[#e3c278]" /> {item.rating.toFixed(1)}
                </span>
                <span className="text-[#787268]">•</span>
                <span className="flex items-center gap-1 text-[#a8a298]">
                  <Clock className="h-3.5 w-3.5" /> {item.prepTimeMinutes} mins
                </span>
              </div>
              <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{item.name}</h1>
              <p className="mt-3 text-sm leading-relaxed text-[#d5cfc4]">{item.description}</p>
            </div>

            {item.variations && item.variations.length > 0 && (
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3c278]">
                  Portion Size
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {item.variations.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVarId(v.id)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        selectedVarId === v.id
                          ? "border-[#e06120] bg-[#e06120]/15"
                          : "border-white/10 bg-[#15151a] hover:border-white/25"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">{v.name}</span>
                        <span className="font-bold text-sm text-[#e3c278]">
                          {formatINR(v.discountedPrice ?? v.price)}
                        </span>
                      </div>
                      {v.servingInfo && <div className="text-[11px] text-[#a8a298] mt-0.5">{v.servingInfo}</div>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {spiceLevels.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e3c278] flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-[#e06120]" /> Spice Level
                </h3>
                <div className="flex flex-wrap gap-2">
                  {spiceLevels.map((lvl) => (
                    <button
                      key={lvl}
                      onClick={() => setSpiceLevel(lvl)}
                      className={cn(
                        "rounded-full border px-4 py-1.5 text-xs font-semibold",
                        spiceLevel === lvl
                          ? "border-[#e06120] bg-[#e06120] text-white"
                          : "border-white/10 bg-[#15151a] text-[#d5cfc4]"
                      )}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {item.addonLinks && item.addonLinks.length > 0 && (
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3c278]">
                  Recommended Add-ons
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {item.addonLinks.map(({ addon }) => {
                    const checked = selectedAddons.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={cn(
                          "flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs",
                          checked ? "border-[#c9a255] bg-[#c9a255]/10" : "border-white/10 bg-[#15151a]"
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedAddons((p) =>
                                checked ? p.filter((x) => x !== addon.id) : [...p, addon.id]
                              )
                            }
                            className="accent-[#e06120]"
                          />
                          <VegMark isVeg={addon.isVeg} />
                          <span>{addon.name}</span>
                        </span>
                        <span className="font-semibold text-[#e3c278]">+{formatINR(addon.price)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#a8a298]">
                Cooking Instructions
              </label>
              <input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Any preference for our chef?"
                className="w-full rounded-xl border border-white/10 bg-[#15151a] px-4 py-2.5 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <div className="flex items-center rounded-xl border border-white/10 bg-[#15151a]">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="px-4 py-3 font-bold">−</button>
                <span className="w-8 text-center text-sm font-bold">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="px-4 py-3 font-bold">+</button>
              </div>
              <button
                onClick={handleAdd}
                disabled={!item.isAvailable}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#e06120] py-3.5 text-sm font-bold text-white shadow-xl shadow-[#e06120]/25 hover:bg-[#f0732d] disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                {item.isAvailable ? `Add to Cart • ${formatINR(totalUnit * qty)}` : "Currently Unavailable"}
              </button>
            </div>
          </div>
        </div>

        {/* Recommended Combos */}
        {recommended.length > 0 && (
          <section className="mt-16 border-t border-white/8 pt-12">
            <h2 className="mb-6 font-display text-2xl font-bold">Recommended Pairings</h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recommended.map((rec) => (
                <FoodCard key={rec.id} item={rec} />
              ))}
            </div>
          </section>
        )}
      </div>
    </StorefrontShell>
  );
}
