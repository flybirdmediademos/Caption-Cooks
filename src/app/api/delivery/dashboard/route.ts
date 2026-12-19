import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) {
    return forbiddenResponse("Delivery access required.");
  }

  const [awaitingOrders, activeBookings, completedBookings, failedBookings, partners, areas, settings] =
    await Promise.all([
      prisma.order.findMany({
        where: {
          orderType: "DELIVERY",
          status: { in: ["ORDER_CONFIRMED", "PREPARING_FOOD", "FOOD_READY"] },
          deliveryBooking: null,
        },
        include: {
          user: { select: { name: true, phone: true } },
          items: true,
          deliveryQuotations: { include: { partner: true }, orderBy: { estimatedCost: "asc" } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.deliveryBooking.findMany({
        where: { status: { in: ["ASSIGNED", "RIDER_AT_RESTAURANT", "PICKED_UP", "OUT_FOR_DELIVERY"] } },
        include: {
          partner: true,
          order: { include: { user: { select: { name: true, phone: true } }, items: true } },
        },
        orderBy: { assignedAt: "desc" },
      }),
      prisma.deliveryBooking.findMany({
        where: { status: "DELIVERED" },
        include: { partner: true, order: { select: { orderNumber: true, grandTotal: true, deliveryAreaName: true } } },
        orderBy: { deliveredAt: "desc" },
        take: 25,
      }),
      prisma.deliveryBooking.findMany({
        where: { status: { in: ["FAILED", "CANCELLED"] } },
        include: { partner: true, order: { select: { orderNumber: true, grandTotal: true, deliveryAreaName: true } } },
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      prisma.deliveryPartner.findMany({ orderBy: { priorityRank: "asc" } }),
      prisma.deliveryArea.findMany({ orderBy: { name: "asc" } }),
      getAllSettings(),
    ]);

  // Partner performance metrics derived from DB
  const allBookings = await prisma.deliveryBooking.findMany({
    select: { partnerId: true, status: true, quotedCost: true },
  });
  const statsMap = new Map<string, { total: number; delivered: number; failed: number; totalCost: number }>();
  for (const b of allBookings) {
    const cur = statsMap.get(b.partnerId) || { total: 0, delivered: 0, failed: 0, totalCost: 0 };
    cur.total++;
    if (b.status === "DELIVERED") cur.delivered++;
    if (b.status === "FAILED" || b.status === "CANCELLED") cur.failed++;
    cur.totalCost += b.quotedCost;
    statsMap.set(b.partnerId, cur);
  }

  const partnerPerformance = partners.map((p) => {
    const st = statsMap.get(p.id) || { total: 0, delivered: 0, failed: 0, totalCost: 0 };
    return {
      ...p,
      stats: {
        ...st,
        avgCost: st.total > 0 ? Math.round(st.totalCost / st.total) : 0,
      },
    };
  });

  return NextResponse.json({
    awaitingOrders,
    activeBookings,
    completedBookings,
    failedBookings,
    partners: partnerPerformance,
    areas,
    selectionMode: settings.deliverySelectionMode,
  });
}
