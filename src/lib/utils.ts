import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

export function formatDateTimeIST(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatTimeIST(date: string | Date | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function csvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const ORDER_STATUS_FLOW = [
  "ORDER_PLACED",
  "ORDER_CONFIRMED",
  "PREPARING_FOOD",
  "FOOD_READY",
  "DELIVERY_PARTNER_ASSIGNED",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  ORDER_PLACED: "Order Placed",
  ORDER_CONFIRMED: "Order Confirmed",
  PREPARING_FOOD: "Preparing Food",
  FOOD_READY: "Food Ready",
  DELIVERY_PARTNER_ASSIGNED: "Partner Assigned",
  PICKED_UP: "Picked Up",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  ORDER_PLACED: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ORDER_CONFIRMED: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  PREPARING_FOOD: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  FOOD_READY: "bg-lime-500/15 text-lime-300 border-lime-500/30",
  DELIVERY_PARTNER_ASSIGNED: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
  PICKED_UP: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  OUT_FOR_DELIVERY: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  DELIVERED: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  CANCELLED: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  REFUNDED: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
};

export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
}

export function allowDemoLogin(): boolean {
  return process.env.ALLOW_DEMO_LOGIN === "true";
}

export function sanitizeImageUrl(url: string | null | undefined, fallback = "/images/dishes/chicken-dum-biryani.jpg"): string {
  if (!url) return fallback;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (url.startsWith("https://") || url.startsWith("http://")) return url;
  return fallback;
}
