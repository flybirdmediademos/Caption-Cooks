"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Flame,
  Clock,
  ShieldCheck,
  Award,
  Sparkles,
  Star,
  MapPin,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Truck,
  ChefHat,
  Phone,
  Mail,
} from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { FoodCard, type CatalogItem } from "@/components/food-card";
import { useApp } from "@/components/providers";
import { sanitizeImageUrl } from "@/lib/utils";
import type { RestaurantConfig } from "@/lib/settings";

interface HomeProps {
  categories: { id: string; name: string; slug: string; imageUrl: string | null; _count: { items: number } }[];
  items: CatalogItem[];
  banners: { id: string; title: string; subtitle: string | null; badge: string | null; imageUrl: string; ctaText: string | null; ctaLink: string | null; placement: string }[];
  promotions: { id: string; title: string; subtitle: string | null; description: string | null; badgeText: string | null; couponCode: string | null; imageUrl: string | null }[];
  coupons: { id: string; code: string; title: string; description: string | null; minOrderValue: number }[];
  reviews: { id: string; authorName: string; rating: number; comment: string; isDemo: boolean }[];
  deliveryAreas: { id: string; name: string; city: string; pincodesJson: string; estimatedMins: number; minOrderValue: number; isPaused: boolean }[];
  settings: RestaurantConfig;
}

export function HomeClient({
  categories,
  items,
  banners,
  promotions,
  coupons,
  reviews,
  deliveryAreas,
  settings,
}: HomeProps) {
  const { toast, setLocation } = useApp();
  const [pincode, setPincode] = useState("");
  const [checkResult, setCheckResult] = useState<{ serviceable: boolean; areaName?: string; estimatedMins?: number; minOrderValue?: number; reason?: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const hero = banners.find((b) => b.placement === "HERO") || banners[0];
  const promoBanners = banners.filter((b) => b.placement !== "HERO").slice(0, 2);

  const bestSellers = items.filter((i) => i.isBestseller).slice(0, 8);
  const chefSpecials = items.filter((i) => i.isChefSpecial).slice(0, 4);
  const trending = items.filter((i) => i.isTrending).slice(0, 4);
  const combos = items.filter((i) => i.category?.slug === "family-combos");

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pincode.length !== 6) return;
    setChecking(true);
    try {
      const res = await fetch("/api/delivery/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode }),
      });
      const data = await res.json();
      setCheckResult(data);
      if (data.serviceable) {
        setLocation(data.areaName || "Warangal", pincode);
      }
    } finally {
      setChecking(false);
    }
  };

  const copyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code);
    toast(`Coupon code ${code} copied! Apply at checkout.`, "success");
  };

  return (
    <StorefrontShell>
      {/* 1. CINEMATIC HERO BANNER */}
      <section className="relative min-h-[78vh] sm:min-h-[82vh] flex items-center overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sanitizeImageUrl(hero?.imageUrl, "/images/hero-biryani.jpg")}
          alt={hero?.title || "Caption Cook Hyderabadi Dum Biryani"}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/85 to-[#09090b]/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c0e] via-transparent to-black/40" />

        <div className="relative mx-auto w-full max-w-7xl px-4 py-20 sm:px-6">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#c9a255]/40 bg-black/50 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#e3c278] backdrop-blur-md">
              <Flame className="h-3.5 w-3.5 text-[#e06120]" />
              {settings.tagline || "Good Food. Great Mood."}
            </div>

            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#f7f3eb] sm:text-6xl lg:text-[64px]">
              {hero?.title || "Royal Dum Biryani, Crafted in Warangal"}
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#d5cfc4] sm:text-lg">
              {hero?.subtitle ||
                "Slow-cooked aged basmati, hand-ground Telangana spices, smoky tandoori kebabs, and generous family spreads delivered piping hot across Warangal."}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href={hero?.ctaLink || "/menu"}
                className="inline-flex items-center gap-2 rounded-full bg-[#e06120] px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-[#e06120]/30 transition hover:bg-[#f0732d] hover:scale-[1.02]"
              >
                Order Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 rounded-full border border-[#f7f3eb]/25 bg-black/40 px-7 py-3.5 text-sm font-semibold text-[#f7f3eb] backdrop-blur-md transition hover:border-[#c9a255] hover:text-[#e3c278]"
              >
                Explore Menu
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-6 text-xs text-[#d5cfc4]">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#e3c278]">
                  <Star className="h-4 w-4 fill-[#e3c278]" />
                </span>
                <div>
                  <div className="font-bold text-[#f7f3eb]">4.8 Demo Rating</div>
                  <div className="text-[#a8a298]">Loved in Warangal</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[#e06120]">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-bold text-[#f7f3eb]">25–38 Mins</div>
                  <div className="text-[#a8a298]">Avg. Local Delivery</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <div className="font-bold text-[#f7f3eb]">Fresh Daily</div>
                  <div className="text-[#a8a298]">Hygienic Kitchen</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FOOD CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              Curated Selection
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#f7f3eb]">
              Explore by Category
            </h2>
          </div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#e06120] hover:text-[#f0732d]"
          >
            Full Menu <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex gap-4 overflow-x-auto pb-3 no-scrollbar md:grid md:grid-cols-4 lg:grid-cols-6 md:overflow-visible">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              href={`/menu?category=${cat.slug}`}
              className="group shrink-0 w-36 md:w-auto flex flex-col items-center rounded-2xl border border-white/8 bg-[#15151a] p-3 text-center transition hover:border-[#c9a255]/50 hover:-translate-y-0.5"
            >
              <div className="relative h-24 w-24 overflow-hidden rounded-full ring-2 ring-white/10 transition group-hover:ring-[#e06120]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sanitizeImageUrl(cat.imageUrl)}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#f7f3eb] group-hover:text-[#e3c278] line-clamp-1">
                {cat.name}
              </h3>
              <span className="text-[11px] text-[#787268]">{cat._count.items} dishes</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. COUPONS STRIP */}
      {coupons.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar md:grid md:grid-cols-4">
            {coupons.map((c) => (
              <button
                key={c.id}
                onClick={() => copyCoupon(c.code)}
                className="shrink-0 w-72 md:w-auto flex items-center justify-between gap-3 rounded-2xl border border-dashed border-[#c9a255]/45 bg-gradient-to-br from-[#191612] to-[#131317] p-4 text-left transition hover:border-[#e06120]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold tracking-wider text-[#e3c278]">{c.code}</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#f7f3eb] truncate">{c.title}</div>
                  <div className="text-[11px] text-[#a8a298]">Min order ₹{c.minOrderValue}</div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#e06120]/15 text-[#e06120]">
                  <Copy className="h-3.5 w-3.5" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 4. BEST SELLERS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#e06120]">
              <Award className="h-3.5 w-3.5" /> Guest Favourites
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#f7f3eb]">
              Best-Selling Dishes
            </h2>
          </div>
          <Link href="/menu?badge=bestseller" className="text-sm font-semibold text-[#e3c278] hover:underline">
            View all
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {bestSellers.map((item) => (
            <FoodCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      {/* 5. PROMOTIONAL BANNERS */}
      {promoBanners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-6 md:grid-cols-2">
            {promoBanners.map((b) => (
              <div
                key={b.id}
                className="group relative min-h-[280px] overflow-hidden rounded-3xl border border-white/10"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sanitizeImageUrl(b.imageUrl)}
                  alt={b.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#09090b]/95 via-[#09090b]/70 to-transparent" />
                <div className="relative flex h-full flex-col justify-end p-7 max-w-md">
                  {b.badge && (
                    <span className="mb-3 w-fit rounded-full bg-[#c9a255] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#0c0c0e]">
                      {b.badge}
                    </span>
                  )}
                  <h3 className="font-display text-2xl font-bold text-[#f7f3eb] sm:text-3xl">
                    {b.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#d5cfc4] line-clamp-2">{b.subtitle}</p>
                  <Link
                    href={b.ctaLink || "/offers"}
                    className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full bg-[#e06120] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#f0732d]"
                  >
                    {b.ctaText || "Order Now"} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 6. CHEF'S SPECIALS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              <Sparkles className="h-3.5 w-3.5" /> Handcrafted Recipes
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#f7f3eb]">
              Chef&apos;s Special Signatures
            </h2>
          </div>
          <Link href="/menu?badge=chef" className="text-sm font-semibold text-[#e3c278] hover:underline">
            Explore specials
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {chefSpecials.map((item) => (
            <FoodCard key={item.id} item={item} />
          ))}
        </div>
      </section>

      {/* 7. TRENDING & FAMILY COMBOS */}
      <section className="border-y border-white/6 bg-[#101014]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#e06120]">
                Hot Right Now
              </p>
              <h2 className="mt-1 mb-6 font-display text-3xl font-bold text-[#f7f3eb]">
                Trending Dishes
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {trending.slice(0, 2).map((item) => (
                  <FoodCard key={item.id} item={item} />
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
                Best Value Feasts
              </p>
              <h2 className="mt-1 mb-6 font-display text-3xl font-bold text-[#f7f3eb]">
                Exclusive Family Combos
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {combos.slice(0, 2).map((item) => (
                  <FoodCard key={item.id} item={item} />
                ))}
              </div>
            </div>
          </div>

          {promotions.length > 0 && (
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {promotions.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-[#c9a255]/25 bg-[#16161c] p-5 flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block rounded-full bg-[#e06120]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#e06120]">
                      {p.badgeText || "OFFER"}
                    </span>
                    <h3 className="mt-3 font-display text-lg font-bold text-[#f7f3eb]">{p.title}</h3>
                    <p className="mt-1 text-xs text-[#a8a298] leading-relaxed">{p.description}</p>
                  </div>
                  {p.couponCode && (
                    <button
                      onClick={() => copyCoupon(p.couponCode!)}
                      className="mt-4 inline-flex w-fit items-center gap-2 rounded-lg border border-dashed border-[#c9a255]/50 px-3 py-1.5 text-xs font-bold text-[#e3c278] hover:bg-[#c9a255]/10"
                    >
                      Use {p.couponCode} <Copy className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 8. WHY CHOOSE CAPTION COOK */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
            The Caption Cook Promise
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
            Why Choose Caption Cook?
          </h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ChefHat, title: "Freshly Ground Spices", desc: "Whole Telangana & Hyderabadi spices roasted and blended daily — zero shortcuts." },
            { icon: Flame, title: "Authentic Dum & Tandoor", desc: "Sealed copper handis and glowing clay ovens lock in smoky aroma and tenderness." },
            { icon: Truck, title: "Smart Local Dispatch", desc: "Multi-partner delivery orchestration across Hanamkonda, Warangal & Kazipet." },
            { icon: ShieldCheck, title: "Transparent & Hygienic", desc: "Live kitchen status tracking, tamper-evident hot packaging, and clean pricing." },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-2xl border border-white/8 bg-[#141419] p-6">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#e06120]/15 text-[#e06120]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#f7f3eb]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a8a298]">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. ABOUT CAPTION COOK & OWNER LAXMAN */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid items-center gap-10 rounded-3xl border border-white/8 bg-[#141419] p-6 sm:p-10 lg:grid-cols-2">
          <div className="relative overflow-hidden rounded-2xl aspect-[4/3]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/about-kitchen.jpg"
              alt="Caption Cook open kitchen"
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-4 left-4 rounded-xl border border-[#c9a255]/30 bg-black/75 px-4 py-2 backdrop-blur-md">
              <div className="text-[10px] uppercase tracking-widest text-[#c9a255]">Founded By</div>
              <div className="font-display text-lg font-bold text-[#f7f3eb]">{settings.ownerName}</div>
            </div>
          </div>
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              Our Story • Warangal
            </p>
            <h2 className="font-display text-3xl font-bold text-[#f7f3eb] sm:text-4xl">
              Good Food. Great Mood.
            </h2>
            <p className="text-sm leading-relaxed text-[#d5cfc4] sm:text-base">
              {settings.aboutStory}
            </p>
            <p className="text-sm leading-relaxed text-[#a8a298]">
              {settings.ownerBio}
            </p>
            <div className="pt-3 flex flex-wrap gap-3">
              <Link href="/about" className="rounded-full bg-[#e06120] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#f0732d]">
                Read Our Story
              </Link>
              <Link href="/contact" className="rounded-full border border-white/15 px-6 py-2.5 text-sm font-semibold text-[#f7f3eb] hover:border-[#c9a255]">
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. CUSTOMER REVIEWS (CLEARLY LABELLED DEMO REVIEWS) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              Guest Voices
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#f7f3eb]">
              What Food Lovers Say
            </h2>
          </div>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-300">
            Demo Customer Reviews (Sample Data)
          </span>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-white/8 bg-[#141419] p-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex gap-0.5 text-[#e3c278]">
                  {Array.from({ length: r.rating }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-[#e3c278]" />
                  ))}
                </div>
                {r.isDemo && (
                  <span className="text-[10px] uppercase tracking-wider text-[#787268]">Demo</span>
                )}
              </div>
              <p className="text-sm leading-relaxed text-[#d5cfc4]">&ldquo;{r.comment}&rdquo;</p>
              <div className="mt-4 text-xs font-bold text-[#f7f3eb]">{r.authorName}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 11. DELIVERY AVAILABILITY CHECKER + LOCATION */}
      <section className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#c9a255]/25 bg-gradient-to-br from-[#191512] to-[#121216] p-7">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#e3c278]">
              <MapPin className="h-4 w-4 text-[#e06120]" /> Delivery Availability Checker
            </div>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#f7f3eb]">
              Do we deliver to your area?
            </h3>
            <p className="mt-1 text-sm text-[#a8a298]">
              Check instant ETA and minimum order value for your Warangal pincode.
            </p>
            <form onSubmit={handleCheck} className="mt-5 flex gap-2.5">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter 6-digit pincode (e.g. 506001)"
                className="flex-1 rounded-xl border border-white/10 bg-[#0c0c0f] px-4 py-3 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
              />
              <button
                type="submit"
                disabled={checking || pincode.length !== 6}
                className="rounded-xl bg-[#e06120] px-5 py-3 text-sm font-bold text-white disabled:opacity-50 hover:bg-[#f0732d]"
              >
                {checking ? "..." : "Check"}
              </button>
            </form>
            {checkResult && (
              <div
                className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                  checkResult.serviceable
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                }`}
              >
                {checkResult.serviceable ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <div>
                  {checkResult.serviceable ? (
                    <>Yes! We deliver to <strong>{checkResult.areaName}</strong> • Est. {checkResult.estimatedMins} mins • Min order ₹{checkResult.minOrderValue}.</>
                  ) : (
                    checkResult.reason
                  )}
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-wrap gap-2">
              {deliveryAreas.map((a) => (
                <span key={a.id} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-[#d5cfc4]">
                  {a.name} {a.isPaused ? "(Paused)" : `• ${a.estimatedMins}m`}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/8 bg-[#141419] p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
                Visit or Reach Out
              </p>
              <h3 className="mt-2 font-display text-2xl font-bold text-[#f7f3eb]">
                {settings.brandName}, {settings.city}
              </h3>
              <div className="mt-5 space-y-3 text-sm text-[#d5cfc4]">
                <p className="flex items-start gap-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#e06120] mt-0.5" />
                  <span>{settings.address}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#c9a255]" />
                  <span>{settings.operatingHours}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#c9a255]" />
                  <span>{settings.phone}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#c9a255]" />
                  <span>{settings.email}</span>
                </p>
              </div>
            </div>
            <div className="mt-6 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs text-amber-200/90">
              All contact numbers, exact street address, and operating hours can be edited live inside <strong>Admin → Restaurant Settings</strong>.
            </div>
          </div>
        </div>
      </section>
    </StorefrontShell>
  );
}
