import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) return forbiddenResponse();
  const partners = await prisma.deliveryPartner.findMany({ orderBy: { priorityRank: "asc" } });
  return NextResponse.json({ partners });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "DELIVERY_MANAGER"].includes(user.roleName)) return forbiddenResponse();

  const body = await req.json();
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (rest.isEnabled !== undefined) data.isEnabled = Boolean(rest.isEnabled);
  if (rest.baseCost !== undefined) data.baseCost = Number(rest.baseCost);
  if (rest.costPerKm !== undefined) data.costPerKm = Number(rest.costPerKm);
  if (rest.avgPickupMins !== undefined) data.avgPickupMins = Number(rest.avgPickupMins);
  if (rest.priorityRank !== undefined) data.priorityRank = Number(rest.priorityRank);
  if (rest.healthStatus !== undefined) data.healthStatus = String(rest.healthStatus);
  if (rest.apiKeyMasked !== undefined) data.apiKeyMasked = String(rest.apiKeyMasked);

  const partner = await prisma.deliveryPartner.update({ where: { id }, data });
  return NextResponse.json({ partner });
}
