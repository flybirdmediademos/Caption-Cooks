"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Clock, Plus, Heart, X, Flame, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers";
import { cn, formatINR, safeJsonParse, sanitizeImageUrl } from "@/lib/utils";

export interface CatalogItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  isVeg: boolean;
  regularPrice: number;
  discountedPrice: number | null;
  imageUrl: string;
  spiceLevelsJson?: string;
  prepTimeMinutes: number;
  isAvailable: boolean;
  isBestseller: boolean;
  isChefSpecial: boolean;
  isTrending?: boolean;
  rating: number;
  reviewCount?: number;
  category?: { name: string; slug: string };
  variations?: {
    id: string;
    name: string;
    price: number;
    discountedPrice: number | null;
    servingInfo?: string | null;
    isDefault?: boolean;
    isAvailable: boolean;
  }[];
  addonLinks?: {
    addon: { id: string; name: string; price: number; isVeg: boolean; isAvailable: boolean };
  }[];
}

export function VegMark({ isVeg, className }: { isVeg: boolean; className?: string }) {
  return (
    <span
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border",
        isVeg ? "border-emerald-500" : "border-rose-500",
        className
      )}
    >
      <span
        className={cn(
          "h-2 w-2 rounded-full",
          isVeg ? "bg-emerald-500" : "bg-rose-500"
        )}
      />
    </span>
  );
}

export function FoodCard({
  item,
  favourited = false,
  onToggleFavourite,
}: {
  item: CatalogItem;
  favourited?: boolean;
  onToggleFavourite?: (id: string) => void;
}) {
  const { addToCart, user, toast } = useApp();
  const [modalOpen, setModalOpen] = useState(false);

  const displayPrice = item.discountedPrice ?? item.regularPrice;
  const hasDiscount = item.discountedPrice !== null && item.discountedPrice < item.regularPrice;
  const pctOff = hasDiscount
    ? Math.round(((item.regularPrice - displayPrice) / item.regularPrice) * 100)
    : 0;

  const hasCustomOptions =
    (item.variations && item.variations.length > 0) ||
    (item.addonLinks && item.addonLinks.length > 0);

  const [selectedVarId, setSelectedVarId] = useState<string | null>(
    item.variations?.find((v) => v.isDefault)?.id || item.variations?.[0]?.id || null
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const spiceLevels = safeJsonParse<string[]>(item.spiceLevelsJson, ["Mild", "Medium", "Spicy"]);
  const [spiceLevel, setSpiceLevel] = useState<string>(spiceLevels[1] || spiceLevels[0] || "");
  const [instructions, setInstructions] = useState("");
  const [qty, setQty] = useState(1);

  const handleQuickAdd = () => {
    if (!item.isAvailable) {
      toast(`${item.name} is currently sold out`, "error");
      return;
    }
    if (hasCustomOptions) {
      setModalOpen(true);
      return;
    }
    addToCart({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      imageUrl: sanitizeImageUrl(item.imageUrl),
      isVeg: item.isVeg,
      unitPrice: displayPrice,
      addonIds: [],
      addons: [],
      spiceLevel: spiceLevels[0] || null,
      quantity: 1,
    });
  };

  const confirmCustomAdd = () => {
    const chosenVar = item.variations?.find((v) => v.id === selectedVarId) || null;
    const unitPrice = chosenVar ? chosenVar.discountedPrice ?? chosenVar.price : displayPrice;
    const chosenAddons = (item.addonLinks || [])
      .filter((l) => selectedAddons.includes(l.addon.id))
      .map((l) => ({ id: l.addon.id, name: l.addon.name, price: l.addon.price }));

    addToCart({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      imageUrl: sanitizeImageUrl(item.imageUrl),
      isVeg: item.isVeg,
      variationId: chosenVar?.id ?? null,
      variationName: chosenVar?.name ?? null,
      unitPrice,
      addonIds: selectedAddons,
      addons: chosenAddons,
      spiceLevel: spiceLevel || null,
      instructions: instructions.trim() || null,
      quantity: qty,
    });
    setModalOpen(false);
    setQty(1);
    setInstructions("");
  };

  const selectedVarPrice =
    item.variations?.find((v) => v.id === selectedVarId)?.discountedPrice ??
    item.variations?.find((v) => v.id === selectedVarId)?.price ??
    displayPrice;
  const addonsSum = (item.addonLinks || [])
    .filter((l) => selectedAddons.includes(l.addon.id))
    .reduce((s, l) => s + l.addon.price, 0);

  return (
    <>
      <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-[#15151a] transition-all duration-300 hover:border-[#c9a255]/40 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-black/50">
        {/* Image */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1e1e26]">
          <Link href={`/menu/${item.slug}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sanitizeImageUrl(item.imageUrl)}
              alt={item.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

          {/* Badges */}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {item.isBestseller && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e06120] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                <Star className="h-3 w-3 fill-white" /> Bestseller
              </span>
            )}
            {item.isChefSpecial && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#c9a255] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0c0c0e] shadow">
                <Sparkles className="h-3 w-3" /> Chef&apos;s Special
              </span>
            )}
            {!item.isAvailable && (
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Sold Out
              </span>
            )}
          </div>

          {hasDiscount && (
            <span className="absolute bottom-3 left-3 rounded-md bg-black/75 border border-[#c9a255]/40 px-2 py-0.5 text-[11px] font-bold text-[#e3c278]">
              {pctOff}% OFF
            </span>
          )}

          {onToggleFavourite && (
            <button
              onClick={() => {
                if (!user) {
                  toast("Please sign in to save favourites", "info");
                  return;
                }
                onToggleFavourite(item.id);
              }}
              aria-label="Toggle favourite"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/80"
            >
              <Heart className={cn("h-4 w-4", favourited && "fill-[#e06120] text-[#e06120]")} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex flex-1 flex-col p-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <VegMark isVeg={item.isVeg} />
              <span className="text-[11px] font-medium text-[#c9a255]">
                {item.category?.name || "Special"}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#e3c278]">
              <Star className="h-3 w-3 fill-[#e3c278]" /> {item.rating.toFixed(1)}
            </div>
          </div>

          <Link href={`/menu/${item.slug}`} className="group-hover:text-[#e3c278] transition">
            <h3 className="font-display text-base font-bold leading-snug text-[#f7f3eb] line-clamp-1">
              {item.name}
            </h3>
          </Link>

          <p className="mt-1 text-xs leading-relaxed text-[#a8a298] line-clamp-2 flex-1">
            {item.description}
          </p>

          <div className="mt-3 flex items-center gap-2 text-[11px] text-[#787268]">
            <Clock className="h-3 w-3" /> {item.prepTimeMinutes} mins
            {hasCustomOptions && <span className="text-[#c9a255]">• Customizable</span>}
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/6 pt-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-[#f7f3eb]">{formatINR(displayPrice)}</span>
              {hasDiscount && (
                <span className="text-xs text-[#787268] line-through">
                  {formatINR(item.regularPrice)}
                </span>
              )}
            </div>
            <button
              onClick={handleQuickAdd}
              disabled={!item.isAvailable}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition",
                item.isAvailable
                  ? "bg-[#e06120] text-white shadow-lg shadow-[#e06120]/20 hover:bg-[#f0732d]"
                  : "bg-white/5 text-[#787268] cursor-not-allowed"
              )}
            >
              <Plus className="h-3.5 w-3.5" />
              {item.isAvailable ? (hasCustomOptions ? "Customize" : "Add") : "Unavailable"}
            </button>
          </div>
        </div>
      </article>

      {/* Customization Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-white/10 bg-[#15151a] shadow-2xl">
            <div className="relative h-48 w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sanitizeImageUrl(item.imageUrl)}
                alt={item.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#15151a] via-black/30 to-transparent" />
              <button
                onClick={() => setModalOpen(false)}
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-3 left-4 right-4 flex items-center gap-2">
                <VegMark isVeg={item.isVeg} />
                <h3 className="font-display text-xl font-bold text-[#f7f3eb]">{item.name}</h3>
              </div>
            </div>

            <div className="p-5 space-y-5">
              <p className="text-xs leading-relaxed text-[#a8a298]">{item.description}</p>

              {/* Portion Variations */}
              {item.variations && item.variations.length > 0 && (
                <div>
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3c278]">
                    Select Portion Size
                  </h4>
                  <div className="space-y-2">
                    {item.variations.map((v) => {
                      const vPrice = v.discountedPrice ?? v.price;
                      return (
                        <label
                          key={v.id}
                          className={cn(
                            "flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm transition",
                            selectedVarId === v.id
                              ? "border-[#e06120] bg-[#e06120]/10"
                              : "border-white/8 bg-[#1b1b22] hover:border-white/20"
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="radio"
                              name={`var-${item.id}`}
                              checked={selectedVarId === v.id}
                              onChange={() => setSelectedVarId(v.id)}
                              className="accent-[#e06120]"
                            />
                            <div>
                              <div className="font-semibold text-[#f7f3eb]">{v.name}</div>
                              {v.servingInfo && (
                                <div className="text-[11px] text-[#a8a298]">{v.servingInfo}</div>
                              )}
                            </div>
                          </div>
                          <span className="font-bold text-[#f7f3eb]">{formatINR(vPrice)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Spice Level */}
              {spiceLevels.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e3c278] flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-[#e06120]" /> Spice Preference
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {spiceLevels.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSpiceLevel(lvl)}
                        className={cn(
                          "rounded-full border px-4 py-1.5 text-xs font-semibold transition",
                          spiceLevel === lvl
                            ? "border-[#e06120] bg-[#e06120] text-white"
                            : "border-white/10 bg-[#1c1c23] text-[#d5cfc4]"
                        )}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Add-ons */}
              {item.addonLinks && item.addonLinks.length > 0 && (
                <div>
                  <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#e3c278]">
                    Add-ons & Extras
                  </h4>
                  <div className="space-y-2">
                    {item.addonLinks.map(({ addon }) => {
                      const checked = selectedAddons.includes(addon.id);
                      return (
                        <label
                          key={addon.id}
                          className={cn(
                            "flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm",
                            checked
                              ? "border-[#c9a255] bg-[#c9a255]/10"
                              : "border-white/8 bg-[#1b1b22]"
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedAddons((prev) =>
                                  checked ? prev.filter((id) => id !== addon.id) : [...prev, addon.id]
                                )
                              }
                              className="accent-[#e06120]"
                            />
                            <VegMark isVeg={addon.isVeg} />
                            <span className="text-[#f7f3eb]">{addon.name}</span>
                          </div>
                          <span className="text-xs font-semibold text-[#e3c278]">
                            +{formatINR(addon.price)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Cooking instructions */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#a8a298]">
                  Special Cooking Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Less oil, extra mint, no onions..."
                  className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-3.5 py-2.5 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
                />
              </div>

              {/* Sticky Footer Action */}
              <div className="flex items-center gap-3 pt-2 border-t border-white/8">
                <div className="flex items-center rounded-xl border border-white/10 bg-[#0d0d11]">
                  <button
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-2.5 text-base font-bold text-[#f7f3eb] hover:text-[#e06120]"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm font-bold">{qty}</span>
                  <button
                    onClick={() => setQty((q) => Math.min(20, q + 1))}
                    className="px-3.5 py-2.5 text-base font-bold text-[#f7f3eb] hover:text-[#e06120]"
                  >
                    +
                  </button>
                </div>
                <button
                  onClick={confirmCustomAdd}
                  className="flex-1 rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white shadow-lg shadow-[#e06120]/25 hover:bg-[#f0732d]"
                >
                  Add Item • {formatINR((selectedVarPrice + addonsSum) * qty)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
