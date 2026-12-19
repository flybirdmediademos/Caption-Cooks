import { NextRequest, NextResponse } from "next/server";
import { checkDeliveryServiceability } from "@/lib/order-engine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await checkDeliveryServiceability({
      pincode: body?.pincode,
      area: body?.area,
      subtotal: Number(body?.subtotal || 0),
      latitude: body?.latitude ? Number(body.latitude) : null,
      longitude: body?.longitude ? Number(body.longitude) : null,
    });
    return NextResponse.json(res);
  } catch (err) {
    console.error("Delivery check error:", err);
    return NextResponse.json({ error: "Failed to check delivery availability." }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const res = await checkDeliveryServiceability({
    pincode: sp.get("pincode"),
    area: sp.get("area"),
    subtotal: Number(sp.get("subtotal") || 0),
  });
  return NextResponse.json(res);
}
