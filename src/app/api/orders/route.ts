import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { calculateOrderPricing } from "@/lib/order-engine";
import { emitRealtimeEvent } from "@/lib/events";
import { sendOrderNotification, verifyRazorpaySignature } from "@/lib/services";

const placeOrderSchema = z.object({
  idempotencyKey: z.string().min(6).max(120).optional(),
  items: z.array(
    z.object({
      menuItemId: z.string(),
      variationId: z.string().optional().nullable(),
      quantity: z.number().int().min(1).max(50),
      addonIds: z.array(z.string()).optional(),
      spiceLevel: z.string().optional().nullable(),
      instructions: z.string().optional().nullable(),
    })
  ).min(1),
  orderType: z.enum(["DELIVERY", "PICKUP"]).default("DELIVERY"),
  addressId: z.string().optional().nullable(),
  addressInline: z
    .object({
      label: z.string().default("Delivery"),
      recipient: z.string().min(2),
      phone: z.string().min(8),
      doorNo: z.string().min(1),
      street: z.string().min(2),
      area: z.string().min(2),
      landmark: z.string().optional().nullable(),
      city: z.string().default("Warangal"),
      state: z.string().default("Telangana"),
      pincode: z.string().regex(/^\d{6}$/),
    })
    .optional()
    .nullable(),
  couponCode: z.string().optional().nullable(),
  paymentMethod: z.enum(["COD", "ONLINE"]).default("COD"),
  paymentSubMethod: z.enum(["COD", "UPI", "CARD", "NETBANKING"]).optional(),
  simulatePaymentFailure: z.boolean().optional(),
  razorpayOrderId: z.string().optional(),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
  customerNote: z.string().max(400).optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();

  const sp = req.nextUrl.searchParams;
  const status = sp.get("status");
  const search = sp.get("search")?.trim();
  const limit = Math.min(200, Math.max(1, Number(sp.get("limit") || 100)));

  const where: Record<string, unknown> = {};
  if (user.roleName === "CUSTOMER") {
    where.userId = user.id;
  } else if (!["SUPER_ADMIN", "KITCHEN_STAFF", "DELIVERY_MANAGER", "STAFF"].includes(user.roleName)) {
    return forbiddenResponse();
  }
  if (status && status !== "ALL") {
    if (status === "LIVE") {
      where.status = { notIn: ["DELIVERED", "CANCELLED", "REFUNDED"] };
    } else {
      where.status = status;
    }
  }
  if (search) {
    where.OR = [
      { orderNumber: { contains: search } },
      { deliveryAreaName: { contains: search } },
      { user: { name: { contains: search } } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      items: true,
      statusHistory: { orderBy: { createdAt: "desc" } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
      deliveryBooking: { include: { partner: true } },
      printJobs: { orderBy: { createdAt: "desc" }, take: 3 },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({ orders });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse("Please sign in to place an order.");

  try {
    const body = await req.json();
    const parsed = placeOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    // Duplicate order submission check (idempotency)
    if (input.idempotencyKey) {
      const existing = await prisma.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true, statusHistory: true, payments: true },
      });
      if (existing) {
        return NextResponse.json({ order: existing, duplicatePrevented: true });
      }
    }

    // Resolve address snapshot
    let addressSnapshot: Record<string, unknown> = {
      label: "Pickup",
      recipient: user.name,
      phone: user.phone || "",
      doorNo: "Pickup at Counter",
      street: "Caption Cook",
      area: "Warangal",
      city: "Warangal",
      state: "Telangana",
      pincode: "506002",
    };
    let resolvedAddressId: string | null = null;
    let pincode: string | null = null;
    let area: string | null = null;
    let lat: number | null = null;
    let lng: number | null = null;

    if (input.orderType === "DELIVERY") {
      if (input.addressId) {
        const addr = await prisma.customerAddress.findFirst({
          where: { id: input.addressId, userId: user.id },
        });
        if (!addr) {
          return NextResponse.json({ error: "Selected address not found." }, { status: 404 });
        }
        resolvedAddressId = addr.id;
        pincode = addr.pincode;
        area = addr.area;
        lat = addr.latitude;
        lng = addr.longitude;
        addressSnapshot = addr;
      } else if (input.addressInline) {
        pincode = input.addressInline.pincode;
        area = input.addressInline.area;
        addressSnapshot = input.addressInline;
      } else {
        return NextResponse.json({ error: "Please select or enter a delivery address." }, { status: 400 });
      }
    }

    // Authoritative server-side pricing & validation
    const pricing = await calculateOrderPricing({
      items: input.items,
      orderType: input.orderType,
      couponCode: input.couponCode,
      userId: user.id,
      pincode,
      area,
      latitude: lat,
      longitude: lng,
    });

    if (pricing.errors.length > 0) {
      return NextResponse.json({ error: pricing.errors[0], details: pricing.errors }, { status: 400 });
    }
    if (input.couponCode && pricing.couponError) {
      return NextResponse.json({ error: pricing.couponError }, { status: 400 });
    }

    // Payment verification (Demo / Razorpay-compatible)
    let paymentStatus = "PENDING";
    let paymentRecordStatus = "PENDING";
    let providerOrderId: string | null = null;
    let providerPaymentId: string | null = null;
    let providerSignature: string | null = null;

    if (input.paymentMethod === "ONLINE") {
      if (input.simulatePaymentFailure) {
        return NextResponse.json(
          { error: "Simulated online payment failed. No order was charged. Please retry or choose Cash on Delivery." },
          { status: 402 }
        );
      }
      if (input.razorpaySignature && input.razorpayOrderId && input.razorpayPaymentId) {
        const ok = verifyRazorpaySignature({
          orderId: input.razorpayOrderId,
          paymentId: input.razorpayPaymentId,
          signature: input.razorpaySignature,
        });
        if (!ok) {
          return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
        }
        providerOrderId = input.razorpayOrderId;
        providerPaymentId = input.razorpayPaymentId;
        providerSignature = input.razorpaySignature;
      } else {
        // Test/Demo Mode auto-captured payment
        const suffix = Date.now().toString().slice(-8);
        providerOrderId = `demo_ord_${suffix}`;
        providerPaymentId = `demo_pay_${suffix}`;
        providerSignature = `demo_sig_${suffix}`;
      }
      paymentStatus = "PAID";
      paymentRecordStatus = "CAPTURED";
    }

    const order = await prisma.$transaction(async (tx) => {
      const count = await tx.order.count();
      const orderNumber = `CC-2026-${String(1001 + count).padStart(4, "0")}`;

      // Decrement finite stock counts safely
      for (const line of pricing.items) {
        const currentItem = await tx.menuItem.findUnique({ where: { id: line.menuItemId } });
        if (currentItem && currentItem.stockCount !== null) {
          if (currentItem.stockCount < line.quantity) {
            throw new Error(`Insufficient stock for ${currentItem.name}`);
          }
          await tx.menuItem.update({
            where: { id: line.menuItemId },
            data: { stockCount: { decrement: line.quantity } },
          });
        }
      }

      const created = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: input.idempotencyKey ?? null,
          userId: user.id,
          addressId: resolvedAddressId,
          deliveryAddressSnap: JSON.stringify(addressSnapshot),
          orderType: input.orderType,
          status: "ORDER_PLACED",
          priority: "NORMAL",
          paymentMethod: input.paymentMethod,
          paymentStatus,
          subtotal: pricing.subtotal,
          discountAmount: pricing.discountAmount,
          couponId: pricing.coupon?.id ?? null,
          couponCode: pricing.coupon?.code ?? null,
          deliveryFee: pricing.deliveryFee,
          packagingFee: pricing.packagingFee,
          taxAmount: pricing.taxAmount,
          grandTotal: pricing.grandTotal,
          estimatedPrepMins: pricing.estimatedPrepMins,
          estimatedDeliveryMins: pricing.estimatedDeliveryMins,
          customerNote: input.customerNote?.trim() || null,
          deliveryAreaName: pricing.deliveryCheck?.areaName ?? (input.orderType === "PICKUP" ? "Store Pickup" : area),
          deliveryPincode: pincode,
          isDemo: process.env.NEXT_PUBLIC_DEMO_MODE !== "false",
          items: {
            create: pricing.items.map((l) => ({
              menuItemId: l.menuItemId,
              itemName: l.itemName,
              isVeg: l.isVeg,
              variationName: l.variationName,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              addonsJson: JSON.stringify(l.addons),
              addonsTotal: l.addonsTotal,
              spiceLevel: l.spiceLevel,
              instructions: l.instructions,
              lineTotal: l.lineTotal,
            })),
          },
          statusHistory: {
            create: {
              status: "ORDER_PLACED",
              note: `Order placed (${input.paymentMethod === "ONLINE" ? "Online Test Payment Paid" : "Cash on Delivery"})`,
              actorName: user.name,
              actorRole: user.roleName,
            },
          },
          payments: {
            create: {
              provider: input.paymentMethod === "ONLINE" ? (process.env.PAYMENT_MODE === "live" ? "RAZORPAY" : "DEMO") : "COD",
              method: input.paymentSubMethod || (input.paymentMethod === "ONLINE" ? "UPI" : "COD"),
              status: paymentRecordStatus,
              amount: pricing.grandTotal,
              providerOrderId,
              providerPaymentId,
              providerSignature,
            },
          },
        },
        include: {
          items: true,
          statusHistory: true,
          payments: true,
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
      });

      if (pricing.coupon) {
        await tx.coupon.update({
          where: { id: pricing.coupon.id },
          data: { usedCount: { increment: 1 } },
        });
        await tx.couponUsage.create({
          data: {
            couponId: pricing.coupon.id,
            userId: user.id,
            orderId: created.id,
            discount: pricing.coupon.discountAmount,
          },
        });
      }

      return created;
    });

    await sendOrderNotification(order.id, "ORDER_CONFIRMED");
    if (input.paymentMethod === "ONLINE") {
      await sendOrderNotification(order.id, "PAYMENT_CONFIRMED");
    }

    emitRealtimeEvent("order:created", {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      data: { grandTotal: order.grandTotal, customerName: user.name, itemCount: order.items.length },
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    console.error("Place order error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to place order." },
      { status: 500 }
    );
  }
}
