import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, logAudit, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const coupons = await prisma.coupon.findMany({
    include: { category: { select: { name: true } }, _count: { select: { usages: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ coupons });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  const coupon = await prisma.coupon.create({
    data: {
      code: String(body.code).trim().toUpperCase(),
      title: String(body.title).trim(),
      description: body.description || null,
      discountType: String(body.discountType || "FLAT"),
      discountValue: Number(body.discountValue || 0),
      minOrderValue: Number(body.minOrderValue || 0),
      maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
      usageLimitTotal: body.usageLimitTotal ? Number(body.usageLimitTotal) : null,
      usageLimitPerUser: Number(body.usageLimitPerUser || 1),
      firstOrderOnly: Boolean(body.firstOrderOnly),
      categoryId: body.categoryId || null,
      validUntil: body.validUntil ? new Date(body.validUntil) : null,
      isActive: body.isActive !== false,
    },
  });
  await logAudit({ user, action: "CREATE_COUPON", entity: "COUPON", entityId: coupon.id, details: { code: coupon.code } });
  return NextResponse.json({ coupon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const { id, ...rest } = await req.json();
  const coupon = await prisma.coupon.update({
    where: { id },
    data: {
      ...(rest.isActive !== undefined ? { isActive: Boolean(rest.isActive) } : {}),
      ...(rest.title !== undefined ? { title: String(rest.title) } : {}),
      ...(rest.discountValue !== undefined ? { discountValue: Number(rest.discountValue) } : {}),
      ...(rest.minOrderValue !== undefined ? { minOrderValue: Number(rest.minOrderValue) } : {}),
      ...(rest.validUntil !== undefined ? { validUntil: rest.validUntil ? new Date(rest.validUntil) : null } : {}),
    },
  });
  return NextResponse.json({ coupon });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.coupon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
