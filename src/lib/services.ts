import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getAllSettings } from "@/lib/settings";
import { emitRealtimeEvent } from "@/lib/events";
import { formatDateTimeIST, safeJsonParse } from "@/lib/utils";

// ==========================================
// 1. KOT THERMAL PRINTING SERVICE (58mm / 80mm ESC/POS)
// ==========================================

export function formatKotTicketText(params: {
  kotNumber: string;
  orderNumber: string;
  orderType: string;
  paperWidth: "58mm" | "80mm";
  createdAt: Date;
  customerName?: string;
  areaName?: string | null;
  customerNote?: string | null;
  items: {
    itemName: string;
    variationName?: string | null;
    quantity: number;
    addonsJson?: string;
    spiceLevel?: string | null;
    instructions?: string | null;
  }[];
  isReprint?: boolean;
}): string {
  const width = params.paperWidth === "58mm" ? 32 : 42;
  const line = "-".repeat(width);
  const dbl = "=".repeat(width);
  const center = (txt: string) => {
    const pad = Math.max(0, Math.floor((width - txt.length) / 2));
    return " ".repeat(pad) + txt;
  };

  const out: string[] = [
    dbl,
    center("CAPTION COOK"),
    center("Good Food. Great Mood."),
    center(params.isReprint ? "*** REPRINT KOT ***" : "*** KITCHEN ORDER TICKET ***"),
    dbl,
    `KOT No  : ${params.kotNumber}`,
    `Order   : ${params.orderNumber}`,
    `Type    : ${params.orderType}`,
    `Time    : ${formatDateTimeIST(params.createdAt)}`,
  ];
  if (params.customerName) out.push(`Guest   : ${params.customerName}`);
  if (params.areaName) out.push(`Zone    : ${params.areaName}`);
  out.push(line);
  out.push(params.paperWidth === "58mm" ? "QTY  ITEM" : "QTY  ITEM                           INFO");
  out.push(line);

  for (const item of params.items) {
    const qtyStr = `${item.quantity}x`.padEnd(5, " ");
    const varTxt = item.variationName ? ` (${item.variationName})` : "";
    out.push(`${qtyStr}${item.itemName}${varTxt}`);
    if (item.spiceLevel) out.push(`     Spice: ${item.spiceLevel}`);
    const addons = safeJsonParse<{ name: string }[]>(item.addonsJson, []);
    if (addons.length > 0) {
      out.push(`     + ${addons.map((a) => a.name).join(", ")}`);
    }
    if (item.instructions) {
      out.push(`     NOTE: ${item.instructions}`);
    }
  }

  if (params.customerNote) {
    out.push(line);
    out.push(`ORDER NOTE: ${params.customerNote}`);
  }
  out.push(dbl);
  out.push(center(`Total Qty: ${params.items.reduce((s, i) => s + i.quantity, 0)}`));
  out.push(center("[SIMULATED ESC/POS PREVIEW]"));
  out.push(dbl);
  return out.join("\n");
}

export async function createKotPrintJob(
  orderId: string,
  options?: { isReprint?: boolean; triggeredBy?: string; paperWidth?: "58mm" | "80mm"; simulateFailure?: boolean }
) {
  const settings = await getAllSettings();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: { select: { name: true } } },
  });
  if (!order) throw new Error("Order not found");

  const paperWidth = options?.paperWidth || settings.printerPaperWidth || "80mm";
  const isReprint = Boolean(options?.isReprint);
  const dupHash = isReprint
    ? null
    : crypto.createHash("sha256").update(`${order.id}:AUTO`).digest("hex");

  // Prevent duplicate automatic prints
  if (dupHash) {
    const existing = await prisma.printJob.findFirst({
      where: { duplicateHash: dupHash },
    });
    if (existing) {
      return { printJob: existing, duplicatePrevented: true };
    }
  }

  const count = await prisma.printJob.count();
  const kotNumber = `KOT-${String(1001 + count).padStart(4, "0")}${isReprint ? "-R" : ""}`;
  const payloadText = formatKotTicketText({
    kotNumber,
    orderNumber: order.orderNumber,
    orderType: order.orderType,
    paperWidth,
    createdAt: new Date(),
    customerName: order.user.name,
    areaName: order.deliveryAreaName,
    customerNote: order.customerNote,
    items: order.items,
    isReprint,
  });

  const isSimulated = process.env.PRINT_MODE !== "network" && process.env.PRINT_MODE !== "bridge";
  const shouldFail = Boolean(options?.simulateFailure);

  const printJob = await prisma.printJob.create({
    data: {
      orderId: order.id,
      kotNumber,
      paperWidth,
      printerTarget: settings.printerTarget || "SIMULATED_KITCHEN_1",
      status: shouldFail ? "FAILED" : isReprint ? "REPRINTED" : "PRINTED",
      isSimulated,
      attempts: 1,
      errorMessage: shouldFail
        ? "Simulated printer offline — retry when thermal printer bridge reconnects."
        : null,
      payloadText,
      duplicateHash: dupHash,
      printedBy: options?.triggeredBy || "SYSTEM_AUTO",
      printedAt: shouldFail ? null : new Date(),
    },
  });

  emitRealtimeEvent("print:updated", {
    orderId: order.id,
    orderNumber: order.orderNumber,
    data: { printJobId: printJob.id, status: printJob.status },
  });

  return { printJob, duplicatePrevented: false };
}

// ==========================================
// 2. DELIVERY AGGREGATOR ADAPTER & AUTO SELECTION
// ==========================================

export type SelectionMode = "LOWEST_COST" | "FASTEST" | "BALANCED" | "MANUAL";

export interface QuotationCandidate {
  partnerId: string;
  partnerCode: string;
  partnerName: string;
  isSimulated: boolean;
  estimatedCost: number;
  pickupMins: number;
  deliveryMins: number;
  distanceKm: number;
  isAvailable: boolean;
  reliabilityPct: number;
  score: number;
}

const SIM_RIDERS = [
  { name: "Ramesh Naik", phone: "90000 10112", vehicle: "TS03 EV 4412" },
  { name: "Suresh Babu", phone: "90000 10224", vehicle: "TS03 AB 8831" },
  { name: "Prakash Rao", phone: "90000 10339", vehicle: "TS03 KL 2290" },
  { name: "Karthik Reddy", phone: "90000 10445", vehicle: "TS03 MN 6714" },
  { name: "Imran Shaik", phone: "90000 10558", vehicle: "TS03 CD 5120" },
];

export async function generateDeliveryQuotations(orderId: string, distanceKm = 3.8) {
  const partners = await prisma.deliveryPartner.findMany({
    where: { isEnabled: true },
    orderBy: { priorityRank: "asc" },
  });

  // Delete older unselected quotes for fresh comparison
  await prisma.deliveryQuotation.deleteMany({
    where: { orderId, isSelected: false },
  });

  const created = [];
  for (const p of partners) {
    const isDown = p.healthStatus === "DOWN";
    const cost = Math.round(p.baseCost + distanceKm * p.costPerKm);
    const travelMins = Math.round((distanceKm / Math.max(10, p.avgSpeedKmph)) * 60);
    const pickupMins = p.avgPickupMins;
    const deliveryMins = pickupMins + travelMins + 4;

    const q = await prisma.deliveryQuotation.create({
      data: {
        orderId,
        partnerId: p.id,
        estimatedCost: cost,
        pickupMins,
        deliveryMins,
        distanceKm,
        isAvailable: !isDown,
        isSimulated: p.isSimulated,
        rawResponseJson: JSON.stringify({
          adapter: p.providerType,
          simulated: p.isSimulated,
          note: p.isSimulated
            ? "Simulated quotation for demo — configure live API keys before production use."
            : "Live adapter pending merchant API verification.",
        }),
      },
    });
    created.push({ ...q, partner: p });
  }

  return created;
}

export async function selectAndBookDeliveryPartner(params: {
  orderId: string;
  mode: SelectionMode;
  manualPartnerId?: string;
  actorName?: string;
  actorRole?: string;
}) {
  const existingBooking = await prisma.deliveryBooking.findUnique({
    where: { orderId: params.orderId },
    include: { partner: true },
  });
  if (existingBooking && existingBooking.status !== "CANCELLED" && existingBooking.status !== "FAILED") {
    return { booking: existingBooking, duplicatePrevented: true };
  }

  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: { address: true },
  });
  if (!order) throw new Error("Order not found");

  let quotes = await prisma.deliveryQuotation.findMany({
    where: { orderId: order.id },
    include: { partner: true },
  });
  if (quotes.length === 0) {
    quotes = await generateDeliveryQuotations(order.id, 3.8);
  }

  const available = quotes.filter((q) => q.isAvailable);
  if (available.length === 0) {
    throw new Error("No enabled delivery partners are currently available.");
  }

  let chosen = available[0];
  if (params.mode === "MANUAL" && params.manualPartnerId) {
    const manual = available.find((q) => q.partnerId === params.manualPartnerId);
    if (!manual) throw new Error("Selected delivery partner is unavailable.");
    chosen = manual;
  } else if (params.mode === "LOWEST_COST") {
    chosen = [...available].sort((a, b) => a.estimatedCost - b.estimatedCost)[0];
  } else if (params.mode === "FASTEST") {
    chosen = [...available].sort((a, b) => a.deliveryMins - b.deliveryMins)[0];
  } else {
    // BALANCED: normalize cost (45%), speed (40%), reliability (15%)
    const maxCost = Math.max(...available.map((q) => q.estimatedCost), 1);
    const maxTime = Math.max(...available.map((q) => q.deliveryMins), 1);
    const scored = available.map((q) => {
      const costScore = 1 - q.estimatedCost / (maxCost * 1.15);
      const timeScore = 1 - q.deliveryMins / (maxTime * 1.15);
      const relScore = q.partner.reliabilityPct / 100;
      const score = Math.round((costScore * 0.45 + timeScore * 0.4 + relScore * 0.15) * 100);
      return { q, score };
    });
    scored.sort((a, b) => b.score - a.score);
    chosen = scored[0].q;
    for (const s of scored) {
      await prisma.deliveryQuotation.update({
        where: { id: s.q.id },
        data: { selectionScore: s.score, isSelected: s.q.id === chosen.id },
      });
    }
  }

  if (params.mode !== "BALANCED") {
    await prisma.deliveryQuotation.updateMany({
      where: { orderId: order.id },
      data: { isSelected: false },
    });
    await prisma.deliveryQuotation.update({
      where: { id: chosen.id },
      data: { isSelected: true, selectionScore: 100 },
    });
  }

  const rider = SIM_RIDERS[Math.floor(Math.random() * SIM_RIDERS.length)];
  const destLat = order.address?.latitude ?? 18.0005;
  const destLng = order.address?.longitude ?? 79.5663;

  const booking = await prisma.deliveryBooking.upsert({
    where: { orderId: order.id },
    update: {
      partnerId: chosen.partnerId,
      selectionMode: params.mode,
      status: "ASSIGNED",
      quotedCost: chosen.estimatedCost,
      riderName: rider.name,
      riderPhone: `${rider.phone} (Demo)`,
      vehicleNumber: rider.vehicle,
      trackingUrl: `/track/${order.orderNumber}`,
      currentLat: 17.9784,
      currentLng: 79.5941,
      destLat,
      destLng,
      progressPct: 15,
      isSimulated: chosen.partner.isSimulated,
      failureReason: null,
      assignedAt: new Date(),
    },
    create: {
      orderId: order.id,
      partnerId: chosen.partnerId,
      externalId: `${chosen.partner.code}-${Date.now().toString().slice(-6)}`,
      selectionMode: params.mode,
      status: "ASSIGNED",
      quotedCost: chosen.estimatedCost,
      riderName: rider.name,
      riderPhone: `${rider.phone} (Demo)`,
      vehicleNumber: rider.vehicle,
      trackingUrl: `/track/${order.orderNumber}`,
      currentLat: 17.9784,
      currentLng: 79.5941,
      destLat,
      destLng,
      progressPct: 15,
      isSimulated: chosen.partner.isSimulated,
    },
    include: { partner: true },
  });

  await prisma.order.update({
    where: { id: order.id },
    data: { status: "DELIVERY_PARTNER_ASSIGNED" },
  });

  await prisma.orderStatusHistory.create({
    data: {
      orderId: order.id,
      status: "DELIVERY_PARTNER_ASSIGNED",
      note: `Assigned ${chosen.partner.name} (${params.mode.replace("_", " ")}, ₹${chosen.estimatedCost}, ETA ${chosen.deliveryMins} mins)${chosen.partner.isSimulated ? " [Simulated]" : ""}`,
      actorName: params.actorName || "Auto Dispatcher",
      actorRole: params.actorRole || "DELIVERY_MANAGER",
    },
  });

  await sendOrderNotification(order.id, "RIDER_ASSIGNED", {
    partnerName: chosen.partner.name,
    riderName: rider.name,
    eta: `${chosen.deliveryMins} mins`,
  });

  emitRealtimeEvent("delivery:updated", {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: "DELIVERY_PARTNER_ASSIGNED",
    data: { bookingId: booking.id, partnerName: chosen.partner.name },
  });

  return { booking, duplicatePrevented: false };
}

// ==========================================
// 3. WHATSAPP & SMS NOTIFICATION ADAPTER (Simulated in Demo Mode)
// ==========================================

function interpolateTemplate(body: string, vars: Record<string, string | number>) {
  return body.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ""));
}

export async function sendOrderNotification(
  orderId: string,
  eventKey: string,
  extraVars: Record<string, string | number> = {}
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { user: { select: { name: true, phone: true, email: true } } },
  });
  if (!order) return;

  const templates = await prisma.notificationTemplate.findMany({
    where: { eventKey, isEnabled: true },
  });

  const isSimulated = process.env.NOTIFICATION_MODE !== "live";
  const recipient = order.user.phone || order.user.email;

  for (const tpl of templates) {
    const rendered = interpolateTemplate(tpl.body, {
      customerName: order.user.name,
      orderNumber: order.orderNumber,
      total: `₹${order.grandTotal}`,
      eta: `${order.estimatedDeliveryMins} mins`,
      ...extraVars,
    });

    await prisma.notificationLog.create({
      data: {
        orderId: order.id,
        channel: tpl.channel,
        eventKey,
        recipient,
        messageBody: rendered,
        status: isSimulated ? "SIMULATED_SENT" : "SENT",
        isSimulated,
      },
    });
  }

  if (templates.length > 0) {
    emitRealtimeEvent("notification:created", {
      orderId: order.id,
      orderNumber: order.orderNumber,
    });
  }
}

export async function sendDirectNotification(params: {
  channel: "WHATSAPP" | "SMS";
  eventKey: string;
  recipient: string;
  vars: Record<string, string | number>;
  fallbackBody: string;
}) {
  const tpl = await prisma.notificationTemplate.findUnique({
    where: { eventKey_channel: { eventKey: params.eventKey, channel: params.channel } },
  });
  const body = tpl && tpl.isEnabled
    ? interpolateTemplate(tpl.body, params.vars)
    : interpolateTemplate(params.fallbackBody, params.vars);
  const isSimulated = process.env.NOTIFICATION_MODE !== "live";

  await prisma.notificationLog.create({
    data: {
      channel: params.channel,
      eventKey: params.eventKey,
      recipient: params.recipient,
      messageBody: body,
      status: isSimulated ? "SIMULATED_SENT" : "SENT",
      isSimulated,
    },
  });
}

// ==========================================
// 4. RAZORPAY-COMPATIBLE SIGNATURE VERIFICATION
// ==========================================

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    // In demo mode without secret, accept only explicit demo signatures
    return params.signature.startsWith("demo_sig_");
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, "utf8"),
      Buffer.from(params.signature, "utf8")
    );
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(rawBody: string, signature: string, secret?: string): boolean {
  if (!secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
