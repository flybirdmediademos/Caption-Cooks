import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, logAudit, unauthorizedResponse } from "@/lib/auth";
import { sendOrderNotification } from "@/lib/services";
import { emitRealtimeEvent } from "@/lib/events";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const [payments, refunds] = await Promise.all([
    prisma.payment.findMany({
      include: { order: { select: { orderNumber: true, status: true, user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 120,
    }),
    prisma.refund.findMany({
      include: { order: { select: { orderNumber: true, user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
  ]);
  return NextResponse.json({ payments, refunds });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const { orderId, paymentId, amount, reason } = await req.json();
  if (!orderId || !amount || !reason) {
    return NextResponse.json({ error: "orderId, amount, and reason are required." }, { status: 400 });
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const refund = await prisma.refund.create({
    data: {
      orderId,
      paymentId: paymentId || null,
      amount: Math.min(Number(amount), order.grandTotal),
      reason: String(reason),
      status: "PROCESSED",
      providerRefundId: `demo_rfnd_${Date.now().toString().slice(-6)}`,
      processedBy: user.email,
    },
  });

  await prisma.order.update({
    where: { id: orderId },
    data: { status: "REFUNDED", paymentStatus: "REFUNDED" },
  });
  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      status: "REFUNDED",
      note: `Refund ₹${refund.amount} processed (Demo): ${refund.reason}`,
      actorName: user.name,
      actorRole: user.roleName,
    },
  });
  if (paymentId) {
    await prisma.payment.update({ where: { id: paymentId }, data: { status: "REFUNDED" } });
  }

  await sendOrderNotification(orderId, "REFUND_CONFIRMED", { total: `₹${refund.amount}` });
  await logAudit({ user, action: "PROCESS_REFUND", entity: "REFUND", entityId: refund.id, details: { orderId, amount: refund.amount } });
  emitRealtimeEvent("order:updated", { orderId, orderNumber: order.orderNumber, status: "REFUNDED" });

  return NextResponse.json({ refund }, { status: 201 });
}
