import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { calculateOrderPricing } from "@/lib/order-engine";

const cartSchema = z.object({
  items: z.array(
    z.object({
      menuItemId: z.string(),
      variationId: z.string().optional().nullable(),
      quantity: z.number().int().min(1).max(50),
      addonIds: z.array(z.string()).optional(),
      spiceLevel: z.string().optional().nullable(),
      instructions: z.string().optional().nullable(),
    })
  ),
  orderType: z.enum(["DELIVERY", "PICKUP"]).default("DELIVERY"),
  couponCode: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
  area: z.string().optional().nullable(),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const parsed = cartSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart data." }, { status: 400 });
    }
    const summary = await calculateOrderPricing({
      ...parsed.data,
      userId: user?.id ?? null,
    });
    return NextResponse.json(summary);
  } catch (err) {
    console.error("Cart calculate error:", err);
    return NextResponse.json({ error: "Failed to calculate order pricing." }, { status: 500 });
  }
}
