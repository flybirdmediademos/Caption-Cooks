import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, logAudit, unauthorizedResponse } from "@/lib/auth";
import { emitRealtimeEvent } from "@/lib/events";
import { getAllSettings } from "@/lib/settings";
import { createKotPrintJob, selectAndBookDeliveryPartner, sendOrderNotification } from "@/lib/services";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getSessionUser();

  const order = await prisma.order.findFirst({
    where: { OR: [{ id }, { orderNumber: id }] },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      payments: { orderBy: { createdAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      deliveryBooking: { include: { partner: true } },
      deliveryQuotations: { include: { partner: true }, orderBy: { estimatedCost: "asc" } },
      printJobs: { orderBy: { createdAt: "desc" } },
      notifications: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  // Allow public tracking summary if searched by exact orderNumber, or full details for owner/staff
  const isStaff = user && ["SUPER_ADMIN", "KITCHEN_STAFF", "DELIVERY_MANAGER", "STAFF"].includes(user.roleName);
  const isOwner = user && user.id === order.userId;

  if (!isStaff && !isOwner) {
    // Public minimal live tracking projection by exact CC-2026-XXXX orderNumber
    if (id.startsWith("CC-")) {
      return NextResponse.json({
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          status: order.status,
          orderType: order.orderType,
          estimatedPrepMins: order.estimatedPrepMins,
          estimatedDeliveryMins: order.estimatedDeliveryMins,
          deliveryAreaName: order.deliveryAreaName,
          createdAt: order.createdAt,
          grandTotal: order.grandTotal,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          items: order.items.map((i) => ({
            id: i.id,
            itemName: i.itemName,
            variationName: i.variationName,
            quantity: i.quantity,
            isVeg: i.isVeg,
            lineTotal: i.lineTotal,
          })),
          statusHistory: order.statusHistory,
          deliveryBooking: order.deliveryBooking
            ? {
                status: order.deliveryBooking.status,
                partner: { name: order.deliveryBooking.partner.name, isSimulated: order.deliveryBooking.partner.isSimulated },
                riderName: order.deliveryBooking.riderName,
                riderPhone: order.deliveryBooking.riderPhone,
                vehicleNumber: order.deliveryBooking.vehicleNumber,
                currentLat: order.deliveryBooking.currentLat,
                currentLng: order.deliveryBooking.currentLng,
                destLat: order.deliveryBooking.destLat,
                destLng: order.deliveryBooking.destLng,
                progressPct: order.deliveryBooking.progressPct,
                isSimulated: order.deliveryBooking.isSimulated,
              }
            : null,
        },
        restricted: true,
      });
    }
    if (!user) return unauthorizedResponse();
    return forbiddenResponse();
  }

  return NextResponse.json({ order });
}

const patchSchema = z.object({
  status: z.enum([
    "ORDER_PLACED",
    "ORDER_CONFIRMED",
    "PREPARING_FOOD",
    "FOOD_READY",
    "DELIVERY_PARTNER_ASSIGNED",
    "PICKED_UP",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
  ]).optional(),
  estimatedPrepMins: z.number().int().min(5).max(180).optional(),
  priority: z.enum(["NORMAL", "HIGH", "URGENT"]).optional(),
  note: z.string().max(300).optional(),
  cancelReason: z.string().max(300).optional(),
});

const STATUS_TO_NOTIF: Record<string, string> = {
  ORDER_CONFIRMED: "ORDER_ACCEPTED",
  PREPARING_FOOD: "PREPARING",
  FOOD_READY: "FOOD_READY",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
  REFUNDED: "REFUND_CONFIRMED",
};

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const { id } = await context.params;
  const order = await prisma.order.findFirst({ where: { OR: [{ id }, { orderNumber: id }] } });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  const nextStatus = parsed.data.status;

  // Authorization rules by role
  if (user.roleName === "CUSTOMER") {
    if (order.userId !== user.id) return forbiddenResponse();
    if (nextStatus !== "CANCELLED" || !["ORDER_PLACED", "ORDER_CONFIRMED"].includes(order.status)) {
      return NextResponse.json(
        { error: "Orders can only be cancelled before preparation begins." },
        { status: 400 }
      );
    }
  } else if (user.roleName === "KITCHEN_STAFF") {
    if (nextStatus && !["PREPARING_FOOD", "FOOD_READY"].includes(nextStatus)) {
      return forbiddenResponse("Kitchen staff can only mark Preparing or Food Ready.");
    }
  } else if (user.roleName === "DELIVERY_MANAGER") {
    if (nextStatus && !["DELIVERY_PARTNER_ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED"].includes(nextStatus)) {
      return forbiddenResponse("Delivery managers can only update delivery statuses.");
    }
  } else if (user.roleName !== "SUPER_ADMIN") {
    return forbiddenResponse();
  }

  const updateData: Record<string, unknown> = {};
  if (nextStatus) {
    updateData.status = nextStatus;
    if (nextStatus === "PREPARING_FOOD" && !order.prepStartedAt) updateData.prepStartedAt = new Date();
    if (nextStatus === "FOOD_READY") updateData.foodReadyAt = new Date();
    if (nextStatus === "DELIVERED") {
      updateData.deliveredAt = new Date();
      if (order.paymentMethod === "COD") updateData.paymentStatus = "PAID";
    }
    if (nextStatus === "CANCELLED") {
      updateData.cancelledAt = new Date();
      updateData.cancelReason = parsed.data.cancelReason || parsed.data.note || "Cancelled";
    }
    if (nextStatus === "REFUNDED") {
      updateData.paymentStatus = "REFUNDED";
    }
  }
  if (parsed.data.estimatedPrepMins) updateData.estimatedPrepMins = parsed.data.estimatedPrepMins;
  if (parsed.data.priority) updateData.priority = parsed.data.priority;

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: updateData,
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
      statusHistory: { orderBy: { createdAt: "desc" } },
      deliveryBooking: { include: { partner: true } },
      printJobs: { orderBy: { createdAt: "desc" } },
    },
  });

  if (nextStatus) {
    await prisma.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: nextStatus,
        note:
          parsed.data.note ||
          parsed.data.cancelReason ||
          (parsed.data.estimatedPrepMins
            ? `Updated to ${nextStatus.replaceAll("_", " ")} (Est. prep ${parsed.data.estimatedPrepMins} mins)`
            : `Updated to ${nextStatus.replaceAll("_", " ")}`),
        actorName: user.name,
        actorRole: user.roleName,
      },
    });

    // Update payment status if COD delivered
    if (nextStatus === "DELIVERED" && order.paymentMethod === "COD") {
      await prisma.payment.updateMany({
        where: { orderId: order.id },
        data: { status: "CAPTURED" },
      });
    }

    // Update delivery booking progress if applicable
    if (updated.deliveryBooking) {
      if (nextStatus === "PICKED_UP") {
        await prisma.deliveryBooking.update({
          where: { id: updated.deliveryBooking.id },
          data: { status: "PICKED_UP", progressPct: 45, pickedUpAt: new Date() },
        });
      } else if (nextStatus === "OUT_FOR_DELIVERY") {
        await prisma.deliveryBooking.update({
          where: { id: updated.deliveryBooking.id },
          data: { status: "OUT_FOR_DELIVERY", progressPct: 75 },
        });
      } else if (nextStatus === "DELIVERED") {
        await prisma.deliveryBooking.update({
          where: { id: updated.deliveryBooking.id },
          data: {
            status: "DELIVERED",
            progressPct: 100,
            currentLat: updated.deliveryBooking.destLat,
            currentLng: updated.deliveryBooking.destLng,
            deliveredAt: new Date(),
          },
        });
      } else if (nextStatus === "CANCELLED") {
        await prisma.deliveryBooking.update({
          where: { id: updated.deliveryBooking.id },
          data: { status: "CANCELLED" },
        });
      }
    }

    // Trigger automated KOT on order accept
    const settings = await getAllSettings();
    let freshPrintJobs = updated.printJobs;
    if (nextStatus === "ORDER_CONFIRMED" && settings.autoPrintKot) {
      try {
        const resKot = await createKotPrintJob(order.id, { triggeredBy: `AUTO (${user.name})` });
        freshPrintJobs = [resKot.printJob, ...updated.printJobs];
      } catch (e) {
        console.error("Auto KOT error:", e);
      }
    }

    // Optionally auto-assign delivery on FOOD_READY
    if (nextStatus === "FOOD_READY" && order.orderType === "DELIVERY" && settings.autoAssignDeliveryOnReady) {
      try {
        await selectAndBookDeliveryPartner({
          orderId: order.id,
          mode: settings.deliverySelectionMode === "MANUAL" ? "BALANCED" : settings.deliverySelectionMode,
          actorName: "Auto Dispatch",
          actorRole: "SYSTEM",
        });
      } catch (e) {
        console.error("Auto assign error:", e);
      }
    }

    const notifKey = STATUS_TO_NOTIF[nextStatus];
    if (notifKey) {
      await sendOrderNotification(order.id, notifKey);
    }

    await logAudit({
      user,
      action: `ORDER_${nextStatus}`,
      entity: "ORDER",
      entityId: order.id,
      details: { orderNumber: order.orderNumber, note: parsed.data.note },
    });

    emitRealtimeEvent(
      ["PREPARING_FOOD", "FOOD_READY"].includes(nextStatus) ? "kitchen:updated" : "order:updated",
      {
        orderId: order.id,
        orderNumber: order.orderNumber,
        status: nextStatus,
      }
    );

    return NextResponse.json({ order: { ...updated, printJobs: freshPrintJobs } });
  }

  emitRealtimeEvent("order:updated", {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: updated.status,
  });

  return NextResponse.json({ order: updated });
}
