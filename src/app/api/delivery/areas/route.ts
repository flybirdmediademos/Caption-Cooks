import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const areas = await prisma.deliveryArea.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json({ areas });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) return forbiddenResponse();

  const body = await req.json();
  const pincodes = Array.isArray(body.pincodes)
    ? body.pincodes
    : String(body.pincodes || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

  const area = await prisma.deliveryArea.create({
    data: {
      name: String(body.name).trim(),
      city: String(body.city || "Warangal"),
      pincodesJson: JSON.stringify(pincodes),
      radiusKm: Number(body.radiusKm || 5),
      minOrderValue: Number(body.minOrderValue || 199),
      baseDeliveryFee: Number(body.baseDeliveryFee || 35),
      perKmFee: Number(body.perKmFee || 7),
      freeDeliveryThreshold: Number(body.freeDeliveryThreshold || 599),
      estimatedMins: Number(body.estimatedMins || 35),
      isActive: body.isActive !== false,
      isPaused: Boolean(body.isPaused),
    },
  });
  return NextResponse.json({ area }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) return forbiddenResponse();

  const body = await req.json();
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (rest.name !== undefined) data.name = String(rest.name).trim();
  if (rest.pincodes !== undefined) {
    const arr = Array.isArray(rest.pincodes)
      ? rest.pincodes
      : String(rest.pincodes).split(",").map((s) => s.trim()).filter(Boolean);
    data.pincodesJson = JSON.stringify(arr);
  }
  if (rest.minOrderValue !== undefined) data.minOrderValue = Number(rest.minOrderValue);
  if (rest.baseDeliveryFee !== undefined) data.baseDeliveryFee = Number(rest.baseDeliveryFee);
  if (rest.perKmFee !== undefined) data.perKmFee = Number(rest.perKmFee);
  if (rest.freeDeliveryThreshold !== undefined) data.freeDeliveryThreshold = Number(rest.freeDeliveryThreshold);
  if (rest.estimatedMins !== undefined) data.estimatedMins = Number(rest.estimatedMins);
  if (rest.isActive !== undefined) data.isActive = Boolean(rest.isActive);
  if (rest.isPaused !== undefined) data.isPaused = Boolean(rest.isPaused);
  if (rest.pauseReason !== undefined) data.pauseReason = String(rest.pauseReason);

  const area = await prisma.deliveryArea.update({ where: { id }, data });
  return NextResponse.json({ area });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.deliveryArea.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
