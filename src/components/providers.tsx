"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

// ==========================================
// TYPES
// ==========================================
export interface SessionUser {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  roleName: string;
  roleDisplayName: string;
  isDemo: boolean;
}

export interface CartEntry {
  key: string; // unique combo of menuItemId + variationId + sorted addonIds + spiceLevel
  menuItemId: string;
  slug: string;
  name: string;
  imageUrl: string;
  isVeg: boolean;
  variationId?: string | null;
  variationName?: string | null;
  unitPrice: number; // display estimate; server recalculates on checkout!
  addonIds: string[];
  addons: { id: string; name: string; price: number }[];
  spiceLevel?: string | null;
  instructions?: string | null;
  quantity: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: "success" | "error" | "info";
}

interface AppContextValue {
  user: SessionUser | null;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartEntry[];
  addToCart: (entry: Omit<CartEntry, "key">) => void;
  updateQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotalEstimate: number;
  locationLabel: string;
  locationPincode: string;
  setLocation: (label: string, pincode: string) => void;
  toast: (message: string, type?: ToastItem["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CART_STORAGE_KEY = "cc_cart_v1";
const LOC_STORAGE_KEY = "cc_loc_v1";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [locationLabel, setLocationLabel] = useState("Hanamkonda");
  const [locationPincode, setLocationPincode] = useState("506001");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, type: ToastItem["type"] = "success") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
    // Restore ephemeral UI cart cache (server validates all prices & stock before ordering!)
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) setCart(JSON.parse(rawCart));
      const rawLoc = localStorage.getItem(LOC_STORAGE_KEY);
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc);
        if (parsed.label) setLocationLabel(parsed.label);
        if (parsed.pincode) setLocationPincode(parsed.pincode);
      }
    } catch {
      // ignore storage errors
    }
  }, [refreshAuth]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const setLocation = useCallback((label: string, pincode: string) => {
    setLocationLabel(label);
    setLocationPincode(pincode);
    try {
      localStorage.setItem(LOC_STORAGE_KEY, JSON.stringify({ label, pincode }));
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (entry: Omit<CartEntry, "key">) => {
      const sortedAddons = [...entry.addonIds].sort().join(",");
      const key = `${entry.menuItemId}|${entry.variationId || ""}|${sortedAddons}|${entry.spiceLevel || ""}|${(entry.instructions || "").trim()}`;
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: Math.min(50, next[idx].quantity + entry.quantity) };
          return next;
        }
        return [...prev, { ...entry, key }];
      });
      toast(`Added ${entry.name} to cart`, "success");
    },
    [toast]
  );

  const updateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    toast("Signed out successfully", "info");
  }, [toast]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotalEstimate = cart.reduce((s, i) => {
    const addonsSum = i.addons.reduce((a, b) => a + b.price, 0);
    return s + (i.unitPrice + addonsSum) * i.quantity;
  }, 0);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        refreshAuth,
        logout,
        cart,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotalEstimate,
        locationLabel,
        locationPincode,
        setLocation,
        toast,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-36 right-4 z-[90] flex flex-col gap-2 md:bottom-24 md:right-6 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/10 bg-[#18181f]/95 px-4 py-3 text-sm text-[#f7f3eb] shadow-2xl backdrop-blur-md transition-all"
          >
            {t.type === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
            {t.type === "error" && <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />}
            {t.type === "info" && <Info className="h-4 w-4 shrink-0 text-[#e3c278]" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
              className="text-[#a8a298] hover:text-white"
              aria-label="Close notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProviders");
  return ctx;
}

export function useRealtimeEvents(onEvent: (data: { type: string; orderId?: string; orderNumber?: string; status?: string; data?: Record<string, unknown> }) => void) {
  useEffect(() => {
    const es = new EventSource("/api/events");
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        onEvent(parsed);
      } catch {
        // ignore ping/parse errors
      }
    };
    return () => {
      es.close();
    };
  }, [onEvent]);
}
