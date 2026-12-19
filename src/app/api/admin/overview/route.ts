import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "STAFF"].includes(user.roleName)) return forbiddenResponse();

  const range = req.nextUrl.searchParams.get("range") || "30d";
  const fromParam = req.nextUrl.searchParams.get("from");
  const toParam = req.nextUrl.searchParams.get("to");

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let rangeStart = new Date(startOfToday.getTime() - 29 * 86400000);
  let rangeEnd = new Date(now.getTime() + 86400000);

  if (range === "today") {
    rangeStart = startOfToday;
  } else if (range === "yesterday") {
    rangeStart = new Date(startOfToday.getTime() - 86400000);
    rangeEnd = startOfToday;
  } else if (range === "7d") {
    rangeStart = new Date(startOfToday.getTime() - 6 * 86400000);
  } else if (range === "30d") {
    rangeStart = new Date(startOfToday.getTime() - 29 * 86400000);
  } else if (range === "custom" && fromParam) {
    rangeStart = new Date(fromParam);
    if (toParam) rangeEnd = new Date(new Date(toParam).getTime() + 86400000);
  }

  const [allOrders, rangeOrders, totalCustomers, recentOrders, failedPrints, activeBookings] =
    await Promise.all([
      prisma.order.findMany({
        select: {
          id: true,
          status: true,
          paymentMethod: true,
          grandTotal: true,
          createdAt: true,
        },
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: rangeStart, lt: rangeEnd } },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.user.count({ where: { role: { name: "CUSTOMER" } } }),
      prisma.order.findMany({
        include: {
          user: { select: { name: true, phone: true } },
          items: true,
          deliveryBooking: { include: { partner: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.printJob.count({ where: { status: "FAILED" } }),
      prisma.deliveryBooking.count({
        where: { status: { in: ["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"] } },
      }),
    ]);

  const valid = (status: string) => !["CANCELLED", "REFUNDED"].includes(status);

  const todayOrders = allOrders.filter((o) => o.createdAt >= startOfToday);
  const todayRevenue = todayOrders
    .filter((o) => valid(o.status))
    .reduce((s, o) => s + o.grandTotal, 0);

  const totalRevenue = allOrders
    .filter((o) => valid(o.status))
    .reduce((s, o) => s + o.grandTotal, 0);

  const rangeValidOrders = rangeOrders.filter((o) => valid(o.status));
  const onlineRevenue = rangeValidOrders
    .filter((o) => o.paymentMethod === "ONLINE")
    .reduce((s, o) => s + o.grandTotal, 0);
  const codRevenue = rangeValidOrders
    .filter((o) => o.paymentMethod === "COD")
    .reduce((s, o) => s + o.grandTotal, 0);

  const statusCounts: Record<string, number> = {
    ORDER_PLACED: 0,
    ORDER_CONFIRMED: 0,
    PREPARING_FOOD: 0,
    FOOD_READY: 0,
    DELIVERY_PARTNER_ASSIGNED: 0,
    PICKED_UP: 0,
    OUT_FOR_DELIVERY: 0,
    DELIVERED: 0,
    CANCELLED: 0,
    REFUNDED: 0,
  };
  for (const o of allOrders) {
    statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
  }

  // Daily revenue & order chart series
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (const o of rangeOrders) {
    const d = o.createdAt;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    const entry = dailyMap.get(key) || { date: label, revenue: 0, orders: 0 };
    entry.orders++;
    if (valid(o.status)) entry.revenue = Math.round(entry.revenue + o.grandTotal);
    dailyMap.set(key, entry);
  }
  const revenueSeries = [...dailyMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((e) => e[1]);

  // Best-selling items
  const itemSales = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of rangeValidOrders) {
    for (const i of o.items) {
      const cur = itemSales.get(i.itemName) || { name: i.itemName, qty: 0, revenue: 0 };
      cur.qty += i.quantity;
      cur.revenue += i.lineTotal;
      itemSales.set(i.itemName, cur);
    }
  }
  const bestSellers = [...itemSales.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const avgOrderValue =
    rangeValidOrders.length > 0
      ? Math.round(rangeValidOrders.reduce((s, o) => s + o.grandTotal, 0) / rangeValidOrders.length)
      : 0;

  return NextResponse.json({
    kpis: {
      todayRevenue: Math.round(todayRevenue),
      totalRevenue: Math.round(totalRevenue),
      todayOrders: todayOrders.length,
      totalOrders: allOrders.length,
      pendingOrders: statusCounts.ORDER_PLACED,
      acceptedOrders: statusCounts.ORDER_CONFIRMED,
      preparingOrders: statusCounts.PREPARING_FOOD,
      readyOrders: statusCounts.FOOD_READY,
      outForDelivery: statusCounts.OUT_FOR_DELIVERY + statusCounts.DELIVERY_PARTNER_ASSIGNED + statusCounts.PICKED_UP,
      deliveredOrders: statusCounts.DELIVERED,
      cancelledOrders: statusCounts.CANCELLED,
      refundedOrders: statusCounts.REFUNDED,
      totalCustomers,
      avgOrderValue,
      onlineRevenue: Math.round(onlineRevenue),
      codRevenue: Math.round(codRevenue),
      failedPrints,
      activeBookings,
    },
    statusCounts,
    revenueSeries,
    bestSellers,
    recentOrders,
  });
}
