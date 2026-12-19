import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "KITCHEN_STAFF"].includes(user.roleName)) {
    return forbiddenResponse("Kitchen access required.");
  }

  const orders = await prisma.order.findMany({
    where: {
      status: { in: ["ORDER_CONFIRMED", "PREPARING_FOOD", "FOOD_READY"] },
    },
    include: {
      user: { select: { name: true } },
      items: true,
      printJobs: { orderBy: { createdAt: "desc" }, take: 2 },
    },
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ orders });
}
