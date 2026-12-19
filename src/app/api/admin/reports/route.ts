import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { csvCell } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const sp = req.nextUrl.searchParams;
  const fromParam = sp.get("from");
  const toParam = sp.get("to");
  const format = sp.get("format"); // csv | json

  const where: Record<string, unknown> = {};
  if (fromParam || toParam) {
    const createdAt: Record<string, Date> = {};
    if (fromParam) createdAt.gte = new Date(fromParam);
    if (toParam) createdAt.lt = new Date(new Date(toParam).getTime() + 86400000);
    where.createdAt = createdAt;
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: { include: { menuItem: { include: { category: true } } } },
      deliveryBooking: { include: { partner: true } },
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (format === "csv") {
    const header = ["Order Number", "Date", "Customer", "Area", "Type", "Status", "Payment", "Subtotal", "Discount", "Coupon", "Delivery Fee", "Tax", "Grand Total"];
    const lines = orders.map((o) =>
      [
        o.orderNumber,
        o.createdAt.toISOString(),
        o.user.name,
        o.deliveryAreaName || "",
        o.orderType,
        o.status,
        `${o.paymentMethod}/${o.paymentStatus}`,
        o.subtotal,
        o.discountAmount,
        o.couponCode || "",
        o.deliveryFee,
        o.taxAmount,
        o.grandTotal,
      ]
        .map(csvCell)
        .join(",")
    );
    return new NextResponse([header.join(","), ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="caption-cook-orders-report.csv"`,
      },
    });
  }

  const valid = (s: string) => !["CANCELLED", "REFUNDED"].includes(s);
  const validOrders = orders.filter((o) => valid(o.status));

  const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
  const categoryMap = new Map<string, { category: string; qty: number; revenue: number }>();
  const hourMap = new Map<number, number>();
  const partnerCostMap = new Map<string, { partner: string; trips: number; totalCost: number }>();
  const paymentMap = new Map<string, { method: string; count: number; amount: number }>();

  for (const o of orders) {
    const h = o.createdAt.getHours();
    hourMap.set(h, (hourMap.get(h) || 0) + 1);
    const pm = paymentMap.get(o.paymentMethod) || { method: o.paymentMethod, count: 0, amount: 0 };
    pm.count++;
    if (valid(o.status)) pm.amount += o.grandTotal;
    paymentMap.set(o.paymentMethod, pm);
    if (o.deliveryBooking) {
      const pName = o.deliveryBooking.partner.name;
      const pc = partnerCostMap.get(pName) || { partner: pName, trips: 0, totalCost: 0 };
      pc.trips++;
      pc.totalCost += o.deliveryBooking.quotedCost;
      partnerCostMap.set(pName, pc);
    }
  }

  for (const o of validOrders) {
    for (const i of o.items) {
      const cur = itemMap.get(i.itemName) || { name: i.itemName, qty: 0, revenue: 0 };
      cur.qty += i.quantity;
      cur.revenue += i.lineTotal;
      itemMap.set(i.itemName, cur);

      const cat = i.menuItem?.category?.name || "Uncategorized";
      const cc = categoryMap.get(cat) || { category: cat, qty: 0, revenue: 0 };
      cc.qty += i.quantity;
      cc.revenue += i.lineTotal;
      categoryMap.set(cat, cc);
    }
  }

  const peakHours = Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, "0")}:00`,
    orders: hourMap.get(h) || 0,
  })).filter((h) => h.orders > 0);

  return NextResponse.json({
    summary: {
      totalOrders: orders.length,
      validOrders: validOrders.length,
      cancelledOrders: orders.filter((o) => o.status === "CANCELLED").length,
      refundedOrders: orders.filter((o) => o.status === "REFUNDED").length,
      grossRevenue: Math.round(validOrders.reduce((s, o) => s + o.grandTotal, 0)),
      totalDiscounts: Math.round(validOrders.reduce((s, o) => s + o.discountAmount, 0)),
      totalDeliveryFees: Math.round(validOrders.reduce((s, o) => s + o.deliveryFee, 0)),
      totalTax: Math.round(validOrders.reduce((s, o) => s + o.taxAmount, 0)),
      avgOrderValue: validOrders.length > 0 ? Math.round(validOrders.reduce((s, o) => s + o.grandTotal, 0) / validOrders.length) : 0,
    },
    itemSales: [...itemMap.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 15),
    categorySales: [...categoryMap.values()].sort((a, b) => b.revenue - a.revenue),
    paymentBreakdown: [...paymentMap.values()],
    partnerCosts: [...partnerCostMap.values()],
    peakHours,
  });
}
