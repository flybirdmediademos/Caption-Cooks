import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { generateDeliveryQuotations, selectAndBookDeliveryPartner, sendOrderNotification } from "@/lib/services";
import { emitRealtimeEvent } from "@/lib/events";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) {
    return forbiddenResponse();
  }

  try {
    const body = await req.json();
    const { action, orderId, mode, manualPartnerId } = body;

    if (!orderId) return NextResponse.json({ error: "orderId required." }, { status: 400 });

    if (action === "QUOTE") {
      const quotes = await generateDeliveryQuotations(orderId, Number(body.distanceKm || 3.8));
      return NextResponse.json({ quotations: quotes });
    }

    const result = await selectAndBookDeliveryPartner({
      orderId,
      mode: mode || "BALANCED",
      manualPartnerId,
      actorName: user.name,
      actorRole: user.roleName,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("Delivery assign error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to assign partner." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) {
    return forbiddenResponse();
  }

  try {
    const body = await req.json();
    const { bookingId, status } = body;
    const booking = await prisma.deliveryBooking.findUnique({
      where: { id: bookingId },
      include: { order: true },
    });
    if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });

    const progressMap: Record<string, number> = {
      ASSIGNED: 15,
      RIDER_AT_RESTAURANT: 30,
      PICKED_UP: 50,
      OUT_FOR_DELIVERY: 78,
      DELIVERED: 100,
    };
    const pct = progressMap[status] ?? booking.progressPct;
    const ratio = pct / 100;
    const startLat = 17.9784;
    const startLng = 79.5941;
    const destLat = booking.destLat ?? 18.0005;
    const destLng = booking.destLng ?? 79.5663;

    const updated = await prisma.deliveryBooking.update({
      where: { id: bookingId },
      data: {
        status,
        progressPct: pct,
        currentLat: startLat + (destLat - startLat) * ratio,
        currentLng: startLng + (destLng - startLng) * ratio,
        pickedUpAt: status === "PICKED_UP" ? new Date() : booking.pickedUpAt,
        deliveredAt: status === "DELIVERED" ? new Date() : booking.deliveredAt,
        failureReason: status === "FAILED" ? body.reason || "Simulated rider cancellation" : booking.failureReason,
      },
      include: { partner: true },
    });

    if (["PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"].includes(status)) {
      await prisma.order.update({
        where: { id: booking.orderId },
        data: {
          status,
          ...(status === "DELIVERED"
            ? {
                deliveredAt: new Date(),
                ...(booking.order.paymentMethod === "COD" ? { paymentStatus: "PAID" } : {}),
              }
            : {}),
        },
      });
      await prisma.orderStatusHistory.create({
        data: {
          orderId: booking.orderId,
          status,
          note: `Delivery updated to ${status.replaceAll("_", " ")} (${updated.partner.name})`,
          actorName: user.name,
          actorRole: user.roleName,
        },
      });
      if (status === "OUT_FOR_DELIVERY") await sendOrderNotification(booking.orderId, "OUT_FOR_DELIVERY");
      if (status === "DELIVERED") await sendOrderNotification(booking.orderId, "DELIVERED");
    }

    emitRealtimeEvent("delivery:updated", {
      orderId: booking.orderId,
      orderNumber: booking.order.orderNumber,
      status,
    });

    return NextResponse.json({ booking: updated });
  } catch (err) {
    console.error("Booking progress update error:", err);
    return NextResponse.json({ error: "Failed to update booking." }, { status: 500 });
  }
}
