import { prisma } from "@/lib/prisma";
import { getAllSettings } from "@/lib/settings";
import { safeJsonParse } from "@/lib/utils";

export interface CartItemInput {
  menuItemId: string;
  variationId?: string | null;
  quantity: number;
  addonIds?: string[];
  spiceLevel?: string | null;
  instructions?: string | null;
}

export interface ComputedOrderLine {
  menuItemId: string;
  itemName: string;
  categoryId: string;
  isVeg: boolean;
  variationId: string | null;
  variationName: string | null;
  unitPrice: number;
  quantity: number;
  addons: { id: string; name: string; price: number }[];
  addonsTotal: number;
  spiceLevel: string | null;
  instructions: string | null;
  lineTotal: number;
  prepTimeMinutes: number;
}

export interface DeliveryCheckResult {
  serviceable: boolean;
  reason?: string;
  areaId?: string;
  areaName?: string;
  city?: string;
  minOrderValue: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  estimatedMins: number;
  distanceKm: number;
}

export interface PricingSummary {
  items: ComputedOrderLine[];
  subtotal: number;
  discountAmount: number;
  coupon: {
    id: string;
    code: string;
    title: string;
    discountType: string;
    discountAmount: number;
  } | null;
  couponError: string | null;
  deliveryFee: number;
  packagingFee: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
  estimatedPrepMins: number;
  estimatedDeliveryMins: number;
  deliveryCheck: DeliveryCheckResult | null;
  errors: string[];
}

function roundINR(val: number): number {
  return Math.round(val * 100) / 100;
}

export function estimateDistanceKm(
  lat1?: number | null,
  lng1?: number | null,
  lat2?: number | null,
  lng2?: number | null
): number {
  // Warangal center default
  const baseLat = lat1 ?? 17.9784;
  const baseLng = lng1 ?? 79.5941;
  if (lat2 == null || lng2 == null) return 3.5;
  const R = 6371;
  const dLat = ((lat2 - baseLat) * Math.PI) / 180;
  const dLng = ((lng2 - baseLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((baseLat * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const d = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.8, roundINR(d * 1.25)); // road factor
}

export async function checkDeliveryServiceability(params: {
  pincode?: string | null;
  area?: string | null;
  subtotal?: number;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<DeliveryCheckResult> {
  const settings = await getAllSettings();
  if (settings.deliveryPaused) {
    return {
      serviceable: false,
      reason: settings.deliveryPauseMessage || "Delivery is temporarily paused.",
      minOrderValue: settings.defaultMinOrderValue,
      deliveryFee: 0,
      freeDeliveryThreshold: 599,
      estimatedMins: 0,
      distanceKm: 0,
    };
  }

  const areas = await prisma.deliveryArea.findMany({
    where: { isActive: true },
  });

  const pin = (params.pincode || "").trim();
  const areaQuery = (params.area || "").trim().toLowerCase();

  let matched = areas.find((a) => {
    const pins = safeJsonParse<string[]>(a.pincodesJson, []);
    return pin && pins.includes(pin);
  });

  if (!matched && areaQuery) {
    matched = areas.find(
      (a) =>
        a.name.toLowerCase().includes(areaQuery) ||
        areaQuery.includes(a.name.toLowerCase()) ||
        a.city.toLowerCase() === areaQuery
    );
  }

  if (!matched) {
    return {
      serviceable: false,
      reason: pin
        ? `Sorry, we do not deliver to pincode ${pin} yet. Supported demo zones include Warangal, Hanamkonda & Kazipet (506001–506009).`
        : "Please enter a valid Warangal / Hanamkonda / Kazipet area or pincode.",
      minOrderValue: settings.defaultMinOrderValue,
      deliveryFee: 0,
      freeDeliveryThreshold: 599,
      estimatedMins: 0,
      distanceKm: 0,
    };
  }

  if (matched.isPaused) {
    return {
      serviceable: false,
      reason: matched.pauseReason || `Delivery to ${matched.name} is temporarily paused.`,
      areaId: matched.id,
      areaName: matched.name,
      city: matched.city,
      minOrderValue: matched.minOrderValue,
      deliveryFee: 0,
      freeDeliveryThreshold: matched.freeDeliveryThreshold,
      estimatedMins: matched.estimatedMins,
      distanceKm: 0,
    };
  }

  const distKm = estimateDistanceKm(17.9784, 79.5941, params.latitude ?? matched.latitude, params.longitude ?? matched.longitude);
  const sub = params.subtotal ?? 0;
  const free = sub >= matched.freeDeliveryThreshold && matched.freeDeliveryThreshold > 0;
  const rawFee = matched.baseDeliveryFee + Math.max(0, distKm - 2) * matched.perKmFee;
  const fee = free ? 0 : Math.round(rawFee);

  return {
    serviceable: true,
    areaId: matched.id,
    areaName: matched.name,
    city: matched.city,
    minOrderValue: matched.minOrderValue,
    deliveryFee: fee,
    freeDeliveryThreshold: matched.freeDeliveryThreshold,
    estimatedMins: matched.estimatedMins,
    distanceKm: distKm,
  };
}

export async function calculateOrderPricing(params: {
  items: CartItemInput[];
  orderType: "DELIVERY" | "PICKUP";
  couponCode?: string | null;
  userId?: string | null;
  pincode?: string | null;
  area?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}): Promise<PricingSummary> {
  const settings = await getAllSettings();
  const errors: string[] = [];

  if (!params.items || params.items.length === 0) {
    errors.push("Your cart is empty.");
  }

  const itemIds = [...new Set(params.items.map((i) => i.menuItemId))];
  const dbItems = await prisma.menuItem.findMany({
    where: { id: { in: itemIds } },
    include: {
      variations: true,
      addonLinks: { include: { addon: true } },
    },
  });
  const itemMap = new Map(dbItems.map((i) => [i.id, i]));

  const lines: ComputedOrderLine[] = [];
  let maxPrepMins = 15;

  for (const input of params.items) {
    const qty = Math.floor(Number(input.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      errors.push("Invalid item quantity.");
      continue;
    }
    const dbItem = itemMap.get(input.menuItemId);
    if (!dbItem) {
      errors.push("One or more items in your cart no longer exist.");
      continue;
    }
    if (!dbItem.isAvailable) {
      errors.push(`"${dbItem.name}" is currently unavailable.`);
      continue;
    }
    if (dbItem.stockCount !== null && dbItem.stockCount < qty) {
      errors.push(`Only ${dbItem.stockCount} left of "${dbItem.name}".`);
      continue;
    }

    let unitPrice = dbItem.discountedPrice ?? dbItem.regularPrice;
    let variationId: string | null = null;
    let variationName: string | null = null;

    if (input.variationId) {
      const v = dbItem.variations.find((vr) => vr.id === input.variationId);
      if (!v || !v.isAvailable) {
        errors.push(`Selected portion for "${dbItem.name}" is unavailable.`);
        continue;
      }
      variationId = v.id;
      variationName = v.name;
      unitPrice = v.discountedPrice ?? v.price;
    } else if (dbItem.variations.length > 0) {
      const def =
        dbItem.variations.find((vr) => vr.isDefault && vr.isAvailable) ||
        dbItem.variations.find((vr) => vr.isAvailable);
      if (def) {
        variationId = def.id;
        variationName = def.name;
        unitPrice = def.discountedPrice ?? def.price;
      }
    }

    const allowedAddonIds = new Set(
      dbItem.addonLinks
        .filter((l) => l.addon.isAvailable)
        .map((l) => l.addonId)
    );
    const selectedAddons: { id: string; name: string; price: number }[] = [];
    for (const aId of input.addonIds || []) {
      if (!allowedAddonIds.has(aId)) continue;
      const link = dbItem.addonLinks.find((l) => l.addonId === aId);
      if (link) {
        selectedAddons.push({
          id: link.addon.id,
          name: link.addon.name,
          price: link.addon.price,
        });
      }
    }
    const addonsTotal = selectedAddons.reduce((s, a) => s + a.price, 0);
    const lineTotal = roundINR((unitPrice + addonsTotal) * qty);
    if (dbItem.prepTimeMinutes > maxPrepMins) {
      maxPrepMins = dbItem.prepTimeMinutes;
    }

    lines.push({
      menuItemId: dbItem.id,
      itemName: dbItem.name,
      categoryId: dbItem.categoryId,
      isVeg: dbItem.isVeg,
      variationId,
      variationName,
      unitPrice,
      quantity: qty,
      addons: selectedAddons,
      addonsTotal,
      spiceLevel: input.spiceLevel ?? null,
      instructions: (input.instructions ?? "").slice(0, 300) || null,
      lineTotal,
      prepTimeMinutes: dbItem.prepTimeMinutes,
    });
  }

  const subtotal = roundINR(lines.reduce((s, l) => s + l.lineTotal, 0));

  // Delivery check
  let deliveryCheck: DeliveryCheckResult | null = null;
  let deliveryFee = 0;

  if (params.orderType === "DELIVERY") {
    if (params.pincode || params.area) {
      deliveryCheck = await checkDeliveryServiceability({
        pincode: params.pincode,
        area: params.area,
        subtotal,
        latitude: params.latitude,
        longitude: params.longitude,
      });
      if (!deliveryCheck.serviceable) {
        errors.push(deliveryCheck.reason || "Delivery area is not serviceable.");
      } else {
        deliveryFee = deliveryCheck.deliveryFee;
        if (subtotal > 0 && subtotal < deliveryCheck.minOrderValue) {
          errors.push(
            `Minimum order value for ${deliveryCheck.areaName} is ₹${deliveryCheck.minOrderValue}.`
          );
        }
      }
    } else if (subtotal > 0 && subtotal < settings.defaultMinOrderValue) {
      errors.push(`Minimum order value is ₹${settings.defaultMinOrderValue}.`);
    }
  }

  // Coupon validation
  let couponResult: PricingSummary["coupon"] = null;
  let couponError: string | null = null;
  let discountAmount = 0;

  if (params.couponCode && params.couponCode.trim()) {
    const code = params.couponCode.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    const now = new Date();
    if (!coupon || !coupon.isActive) {
      couponError = `Coupon "${code}" is invalid or inactive.`;
    } else if (coupon.validFrom > now) {
      couponError = `Coupon "${code}" is not active yet.`;
    } else if (coupon.validUntil && coupon.validUntil < now) {
      couponError = `Coupon "${code}" has expired.`;
    } else if (
      coupon.usageLimitTotal !== null &&
      coupon.usedCount >= coupon.usageLimitTotal
    ) {
      couponError = `Coupon "${code}" has reached its usage limit.`;
    } else if (subtotal < coupon.minOrderValue) {
      couponError = `Add ₹${Math.ceil(coupon.minOrderValue - subtotal)} more to use "${code}".`;
    } else {
      let eligible = true;
      if (params.userId) {
        if (coupon.firstOrderOnly) {
          const priorOrders = await prisma.order.count({
            where: {
              userId: params.userId,
              status: { notIn: ["CANCELLED", "REFUNDED"] },
            },
          });
          if (priorOrders > 0) {
            couponError = `Coupon "${code}" is valid only on your first order.`;
            eligible = false;
          }
        }
        if (eligible) {
          const userUsed = await prisma.couponUsage.count({
            where: { couponId: coupon.id, userId: params.userId },
          });
          if (userUsed >= coupon.usageLimitPerUser) {
            couponError = `You have already used coupon "${code}".`;
            eligible = false;
          }
        }
      }

      // Check category/item scope if applicable
      let eligibleBase = subtotal;
      if (eligible && coupon.categoryId) {
        eligibleBase = lines
          .filter((l) => l.categoryId === coupon.categoryId)
          .reduce((s, l) => s + l.lineTotal, 0);
        if (eligibleBase <= 0) {
          couponError = `Coupon "${code}" applies only to a specific food category not in your cart.`;
          eligible = false;
        }
      }
      const allowedItemIds = safeJsonParse<string[]>(coupon.itemIdsJson, []);
      if (eligible && allowedItemIds.length > 0) {
        eligibleBase = lines
          .filter((l) => allowedItemIds.includes(l.menuItemId))
          .reduce((s, l) => s + l.lineTotal, 0);
        if (eligibleBase <= 0) {
          couponError = `Coupon "${code}" does not apply to the items in your cart.`;
          eligible = false;
        }
      }

      if (eligible) {
        if (coupon.discountType === "FLAT") {
          discountAmount = Math.min(coupon.discountValue, eligibleBase);
        } else if (coupon.discountType === "PERCENT") {
          discountAmount = (eligibleBase * coupon.discountValue) / 100;
          if (coupon.maxDiscount !== null) {
            discountAmount = Math.min(discountAmount, coupon.maxDiscount);
          }
        } else if (coupon.discountType === "FREE_DELIVERY") {
          discountAmount = deliveryFee;
          deliveryFee = 0;
        } else if (coupon.discountType === "BOGO") {
          // Discount lowest unit price when at least 2 qualifying items exist
          const units: number[] = [];
          for (const l of lines) {
            if (allowedItemIds.length === 0 || allowedItemIds.includes(l.menuItemId)) {
              for (let i = 0; i < l.quantity; i++) units.push(l.unitPrice);
            }
          }
          if (units.length >= 2) {
            units.sort((a, b) => a - b);
            discountAmount = units[0];
          } else {
            couponError = `Add at least 2 eligible items to unlock BOGO coupon "${code}".`;
          }
        }

        if (!couponError) {
          discountAmount = roundINR(discountAmount);
          if (coupon.discountType !== "FREE_DELIVERY") {
            discountAmount = Math.min(discountAmount, subtotal);
          }
          couponResult = {
            id: coupon.id,
            code: coupon.code,
            title: coupon.title,
            discountType: coupon.discountType,
            discountAmount,
          };
        }
      }
    }
  }

  const packagingFee = params.orderType === "DELIVERY" && subtotal > 0 ? settings.packagingFee : 0;
  const taxableAmount = Math.max(
    0,
    subtotal - (couponResult?.discountType === "FREE_DELIVERY" ? 0 : discountAmount) + packagingFee
  );
  const taxPct = settings.gstPct;
  const taxAmount = roundINR((taxableAmount * taxPct) / 100);
  const effectiveDiscount =
    couponResult?.discountType === "FREE_DELIVERY" ? 0 : discountAmount;
  const grandTotal = roundINR(
    Math.max(0, subtotal - effectiveDiscount + deliveryFee + packagingFee + taxAmount)
  );

  const estimatedPrepMins = maxPrepMins + Math.min(15, lines.length * 2);
  const estimatedDeliveryMins =
    params.orderType === "DELIVERY"
      ? (deliveryCheck?.estimatedMins ?? 35) + Math.max(0, estimatedPrepMins - 20)
      : estimatedPrepMins;

  return {
    items: lines,
    subtotal,
    discountAmount,
    coupon: couponResult,
    couponError,
    deliveryFee,
    packagingFee,
    taxPct,
    taxAmount,
    grandTotal,
    estimatedPrepMins,
    estimatedDeliveryMins,
    deliveryCheck,
    errors,
  };
}
