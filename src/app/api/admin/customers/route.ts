import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const customers = await prisma.user.findMany({
    where: { role: { name: "CUSTOMER" } },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      isDemo: true,
      createdAt: true,
      lastLoginAt: true,
      orders: { select: { id: true, grandTotal: true, status: true, createdAt: true } },
      addresses: { take: 1, select: { area: true, pincode: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows = customers.map((c) => {
    const valid = c.orders.filter((o) => !["CANCELLED", "REFUNDED"].includes(o.status));
    return {
      ...c,
      orderCount: c.orders.length,
      totalSpent: Math.round(valid.reduce((s, o) => s + o.grandTotal, 0)),
      lastOrderAt: c.orders[0]?.createdAt ?? null,
    };
  });

  return NextResponse.json({ customers: rows });
}
