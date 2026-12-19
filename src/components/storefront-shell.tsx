"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MapPin,
  Search,
  ShoppingBag,
  User,
  Home,
  UtensilsCrossed,
  ClipboardList,
  MessageCircle,
  X,
  Flame,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ChefHat,
  Truck,
} from "lucide-react";
import { useApp } from "@/components/providers";
import { cn } from "@/lib/utils";

interface PublicSettings {
  brandName?: string;
  tagline?: string;
  ownerName?: string;
  city?: string;
  state?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  operatingHours?: string;
  footerNote?: string;
}

export function StorefrontShell({
  children,
  hideMobileNav = false,
}: {
  children: React.ReactNode;
  hideMobileNav?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, cartCount, locationLabel, locationPincode, setLocation, toast } = useApp();
  const [settings, setSettings] = useState<PublicSettings>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [locOpen, setLocOpen] = useState(false);
  const [pinInput, setPinInput] = useState(locationPincode);
  const [locResult, setLocResult] = useState<{ serviceable: boolean; areaName?: string; estimatedMins?: number; reason?: string } | null>(null);
  const [checkingLoc, setCheckingLoc] = useState(false);
  const [waModalOpen, setWaModalOpen] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    setSearchOpen(false);
    router.push(`/menu?search=${encodeURIComponent(searchQ.trim())}`);
  };

  const checkPincode = async (pin: string) => {
    setCheckingLoc(true);
    setLocResult(null);
    try {
      const res = await fetch("/api/delivery/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pincode: pin }),
      });
      const data = await res.json();
      setLocResult(data);
      if (data.serviceable) {
        setLocation(data.areaName || "Warangal", pin);
        toast(`Delivering to ${data.areaName} (${data.estimatedMins} mins)`, "success");
      }
    } catch {
      setLocResult({ serviceable: false, reason: "Could not verify pincode." });
    } finally {
      setCheckingLoc(false);
    }
  };

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Explore Menu" },
    { href: "/offers", label: "Special Offers" },
    { href: "/track", label: "Track Order" },
    { href: "/about", label: "About Us" },
    { href: "/contact", label: "Contact" },
  ];

  const brandName = settings.brandName || "Caption Cook";
  const tagline = settings.tagline || "Good Food. Great Mood.";

  return (
    <div className="min-h-screen flex flex-col bg-[#0c0c0e] text-[#f7f3eb]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 border-b border-white/8 bg-[#0c0c0e]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:h-[72px]">
          {/* Logo + Location */}
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e06120] to-[#b84610] shadow-lg shadow-[#e06120]/25 ring-1 ring-[#c9a255]/40 transition-transform group-hover:scale-105">
                <Flame className="h-5 w-5 text-[#f7f3eb]" />
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="font-display text-lg font-bold tracking-tight text-[#f7f3eb]">
                  {brandName}
                </div>
                <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#c9a255]">
                  Warangal
                </div>
              </div>
            </Link>

            <button
              onClick={() => {
                setPinInput(locationPincode);
                setLocResult(null);
                setLocOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[#16161b] px-3 py-1.5 text-xs text-[#f7f3eb] transition hover:border-[#c9a255]/50 max-w-[165px] sm:max-w-[210px]"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e06120]" />
              <span className="truncate font-medium">{locationLabel}</span>
              <span className="text-[#a8a298] hidden sm:inline">• {locationPincode}</span>
            </button>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6">
            {navLinks.map((l) => {
              const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cn(
                    "text-sm font-medium transition-colors whitespace-nowrap",
                    active ? "text-[#e3c278]" : "text-[#d5cfc4] hover:text-[#f7f3eb]"
                  )}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#16161b] text-[#f7f3eb] transition hover:border-[#c9a255]/50 hover:text-[#e3c278]"
              aria-label="Search menu"
            >
              <Search className="h-4 w-4" />
            </button>

            <Link
              href={user ? (user.roleName === "CUSTOMER" ? "/account" : user.roleName === "KITCHEN_STAFF" ? "/kitchen" : user.roleName === "DELIVERY_MANAGER" ? "/delivery" : "/admin") : "/login"}
              className="hidden sm:flex items-center gap-2 rounded-full border border-white/10 bg-[#16161b] px-3.5 h-10 text-xs font-medium text-[#f7f3eb] transition hover:border-[#c9a255]/50"
            >
              <User className="h-4 w-4 text-[#c9a255]" />
              <span className="max-w-[96px] truncate">
                {user ? user.name.split(" ")[0] : "Sign In"}
              </span>
            </Link>

            <Link
              href="/cart"
              className="relative flex items-center gap-2 rounded-full bg-[#e06120] px-3.5 sm:px-4 h-10 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-[#e06120]/25 transition hover:bg-[#f0732d]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#f7f3eb] px-1 text-[11px] font-bold text-[#0c0c0e]">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={cn("flex-1", !hideMobileNav && "pb-20 md:pb-0")}>{children}</main>

      {/* Footer */}
      <footer className="border-t border-white/8 bg-[#0a0a0c] text-[#a8a298]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#e06120] to-[#b84610]">
                  <Flame className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="font-display text-xl font-bold text-[#f7f3eb]">{brandName}</div>
                  <div className="text-xs text-[#c9a255]">{tagline}</div>
                </div>
              </div>
              <p className="text-sm leading-relaxed">
                Premium restaurant ordering crafted for {settings.city || "Warangal"}, {settings.state || "Telangana"}. Owner: <span className="text-[#f7f3eb]">{settings.ownerName || "Laxman"}</span>.
              </p>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#c9a255]/30 bg-[#c9a255]/10 px-3 py-1 text-[11px] text-[#e3c278]">
                Demo Mode — Editable in Admin Settings
              </div>
            </div>

            <div>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#f7f3eb]">
                Explore
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li><Link href="/menu" className="hover:text-[#e3c278] transition">Explore Full Menu</Link></li>
                <li><Link href="/menu?category=biryani" className="hover:text-[#e3c278] transition">Royal Biryanis</Link></li>
                <li><Link href="/menu?category=family-combos" className="hover:text-[#e3c278] transition">Family Combos</Link></li>
                <li><Link href="/offers" className="hover:text-[#e3c278] transition">Special Offers & Coupons</Link></li>
                <li><Link href="/track" className="hover:text-[#e3c278] transition">Live Order Tracking</Link></li>
                <li><Link href="/about" className="hover:text-[#e3c278] transition">About Laxman & Story</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#f7f3eb]">
                Policies & Portals
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li><Link href="/policies/privacy" className="hover:text-[#e3c278] transition">Privacy Policy</Link></li>
                <li><Link href="/policies/terms" className="hover:text-[#e3c278] transition">Terms & Conditions</Link></li>
                <li><Link href="/policies/cancellation" className="hover:text-[#e3c278] transition">Cancellation & Refund</Link></li>
                <li><Link href="/policies/delivery" className="hover:text-[#e3c278] transition">Delivery Policy</Link></li>
                <li className="pt-2 flex flex-wrap gap-2">
                  <Link href="/admin/login" className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#15151a] px-2.5 py-1 text-[11px] text-[#e3c278] hover:border-[#c9a255]/50">
                    <ShieldCheck className="h-3 w-3" /> Admin
                  </Link>
                  <Link href="/kitchen/login" className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#15151a] px-2.5 py-1 text-[11px] text-[#f7f3eb] hover:border-[#c9a255]/50">
                    <ChefHat className="h-3 w-3" /> Kitchen
                  </Link>
                  <Link href="/delivery/login" className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#15151a] px-2.5 py-1 text-[11px] text-[#f7f3eb] hover:border-[#c9a255]/50">
                    <Truck className="h-3 w-3" /> Delivery
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 text-sm">
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-[#f7f3eb]">
                Location & Hours
              </h3>
              <p className="text-[#d5cfc4]">{settings.address || "Editable in Admin Settings — Warangal, Telangana"}</p>
              <p>Hours: {settings.operatingHours || "Configure in Admin Settings"}</p>
              <p>Phone: {settings.phone || "Configure in Admin Settings"}</p>
              <p>Email: {settings.email || "contact@captioncook.demo"}</p>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/8 pt-6 text-xs sm:flex-row">
            <p>© {new Date().getFullYear()} {brandName}, Warangal. All rights reserved.</p>
            <p className="text-[#787268]">{settings.footerNote || "Currency: INR (₹) • Time Zone: Asia/Kolkata"}</p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Enquiry Button */}
      <button
        onClick={() => {
          const digits = (settings.whatsapp || "").replace(/\D/g, "");
          if (digits) {
            const waNumber = digits.length === 10 ? `91${digits}` : digits;
            window.open(
              `https://wa.me/${waNumber}?text=${encodeURIComponent("Hi Caption Cook! I would like to enquire about an order.")}`,
              "_blank",
              "noopener,noreferrer"
            );
          } else {
            setWaModalOpen(true);
          }
        }}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/40 ring-2 ring-[#25D366]/35 transition hover:scale-105 hover:bg-[#1ebe5a] md:bottom-6 md:right-6"
        aria-label="WhatsApp Enquiry"
        title="Chat on WhatsApp"
      >
        <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current" aria-hidden="true">
          <path d="M16.004 2.667C8.64 2.667 2.667 8.64 2.667 16c0 2.346.613 4.637 1.778 6.656L2.667 29.333l6.86-1.74A13.26 13.26 0 0 0 16.004 29.333c7.36 0 13.33-5.973 13.33-13.333 0-7.36-5.97-13.333-13.33-13.333zm0 24.444a11.06 11.06 0 0 1-5.643-1.547l-.405-.24-4.07 1.032 1.086-3.968-.264-.418A11.055 11.055 0 0 1 4.89 16c0-6.126 4.985-11.111 11.114-11.111 6.126 0 11.107 4.985 11.107 11.111 0 6.127-4.98 11.111-11.107 11.111zm6.094-8.32c-.334-.167-1.974-.974-2.28-1.085-.306-.112-.528-.167-.75.167-.223.334-.862 1.085-1.057 1.307-.195.223-.39.25-.723.084-.334-.167-1.41-.52-2.685-1.658-.993-.885-1.663-1.978-1.858-2.312-.195-.334-.02-.515.146-.68.15-.15.334-.39.5-.585.167-.195.223-.334.334-.557.111-.222.056-.417-.028-.584-.083-.167-.75-1.808-1.028-2.476-.27-.65-.546-.561-.75-.572-.195-.01-.417-.012-.64-.012-.222 0-.584.083-.89.417-.306.334-1.167 1.14-1.167 2.781 0 1.641 1.195 3.226 1.362 3.449.167.222 2.352 3.592 5.699 5.037.796.344 1.418.549 1.903.702.799.254 1.527.218 2.102.132.641-.096 1.974-.807 2.252-1.586.278-.779.278-1.446.195-1.586-.084-.139-.306-.222-.64-.39z" />
        </svg>
      </button>

      {/* Mobile Sticky Bottom Navigation */}
      {!hideMobileNav && (
        <nav className="fixed bottom-0 inset-x-0 z-50 border-t border-white/10 bg-[#0d0d11]/95 backdrop-blur-xl md:hidden">
          <div className="grid grid-cols-5 h-16">
            {[
              { href: "/", icon: Home, label: "Home" },
              { href: "/menu", icon: UtensilsCrossed, label: "Menu" },
              { href: "/cart", icon: ShoppingBag, label: "Cart", badge: cartCount },
              { href: user ? "/account?tab=orders" : "/track", icon: ClipboardList, label: "Orders" },
              { href: user ? "/account" : "/login", icon: User, label: "Profile" },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href.split("?")[0]);
              return (
                <Link
                  key={tab.label}
                  href={tab.href}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition",
                    active ? "text-[#e06120]" : "text-[#a8a298]"
                  )}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {tab.badge ? (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#e06120] px-1 text-[9px] font-bold text-white">
                        {tab.badge}
                      </span>
                    ) : null}
                  </div>
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/75 p-4 pt-20 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#15151a] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold">Search Caption Cook</h3>
              <button onClick={() => setSearchOpen(false)} className="text-[#a8a298] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSearch} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search biryani, chicken 65, paneer, naan, combos..."
                className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-3 text-sm text-[#f7f3eb] placeholder:text-[#787268] focus:border-[#e06120] focus:outline-none"
              />
              <button type="submit" className="rounded-xl bg-[#e06120] px-5 py-3 text-sm font-semibold text-white hover:bg-[#f0732d]">
                Search
              </button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {["Dum Biryani", "Chicken 65", "Apollo Fish", "Butter Chicken", "Family Combo", "Garlic Naan"].map((chip) => (
                <button
                  key={chip}
                  onClick={() => {
                    setSearchOpen(false);
                    router.push(`/menu?search=${encodeURIComponent(chip)}`);
                  }}
                  className="rounded-full border border-white/10 bg-[#1d1d24] px-3 py-1 text-xs text-[#d5cfc4] hover:border-[#c9a255]/50 hover:text-[#e3c278]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Location Selector Modal */}
      {locOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#15151a] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold">Check Delivery Zone</h3>
              <button onClick={() => setLocOpen(false)} className="text-[#a8a298] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#a8a298] mb-4">
              Enter your Warangal, Hanamkonda, or Kazipet pincode to check live serviceability & ETA. (Demo zones: 506001–506009)
            </p>
            <div className="flex gap-2">
              <input
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="e.g. 506001"
                className="flex-1 rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-2.5 text-sm text-[#f7f3eb] focus:border-[#e06120] focus:outline-none"
              />
              <button
                onClick={() => checkPincode(pinInput)}
                disabled={checkingLoc || pinInput.length !== 6}
                className="rounded-xl bg-[#e06120] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {checkingLoc ? "Checking..." : "Check"}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {[
                { label: "Hanamkonda", pin: "506001" },
                { label: "Chowrasta", pin: "506002" },
                { label: "Kazipet", pin: "506003" },
                { label: "Subedari", pin: "506004" },
              ].map((z) => (
                <button
                  key={z.pin}
                  onClick={() => {
                    setPinInput(z.pin);
                    checkPincode(z.pin);
                  }}
                  className="rounded-full border border-white/10 bg-[#1c1c22] px-3 py-1 text-xs text-[#d5cfc4] hover:border-[#e06120]"
                >
                  {z.label} ({z.pin})
                </button>
              ))}
            </div>
            {locResult && (
              <div
                className={cn(
                  "mt-4 flex items-start gap-2.5 rounded-xl border p-3 text-xs",
                  locResult.serviceable
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                )}
              >
                {locResult.serviceable ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <div>
                  {locResult.serviceable ? (
                    <>Delivering to <strong>{locResult.areaName}</strong> in approx. {locResult.estimatedMins} mins.</>
                  ) : (
                    locResult.reason
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Config Info Modal */}
      {waModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#15151a] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-semibold flex items-center gap-2">
                <MessageCircle className="h-5 w-5 text-emerald-400" /> WhatsApp Enquiry
              </h3>
              <button onClick={() => setWaModalOpen(false)} className="text-[#a8a298] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-[#d5cfc4] leading-relaxed mb-4">
              Business WhatsApp number is not configured yet in this demo environment. Add your real WhatsApp number in <strong>Admin → Restaurant Settings</strong> to activate direct chat links.
            </p>
            <button onClick={() => setWaModalOpen(false)} className="w-full rounded-xl bg-[#e06120] py-2.5 text-sm font-semibold text-white">
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
