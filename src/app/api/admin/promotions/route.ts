import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { emitRealtimeEvent } from "@/lib/events";

export async function GET() {
  const [banners, promotions] = await Promise.all([
    prisma.banner.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.promotion.findMany({ orderBy: { createdAt: "desc" } }),
  ]);
  return NextResponse.json({ banners, promotions });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  if (body.kind === "BANNER") {
    const banner = await prisma.banner.create({
      data: {
        title: String(body.title),
        subtitle: body.subtitle || null,
        badge: body.badge || null,
        imageUrl: String(body.imageUrl || "/images/hero-biryani.jpg"),
        ctaText: body.ctaText || "Order Now",
        ctaLink: body.ctaLink || "/menu",
        placement: body.placement || "PROMO",
        isActive: body.isActive !== false,
      },
    });
    emitRealtimeEvent("settings:updated");
    return NextResponse.json({ banner }, { status: 201 });
  }
  const promotion = await prisma.promotion.create({
    data: {
      title: String(body.title),
      subtitle: body.subtitle || null,
      description: body.description || null,
      badgeText: body.badgeText || null,
      couponCode: body.couponCode || null,
      imageUrl: body.imageUrl || "/images/dishes/family-biryani-combo.jpg",
      promoType: body.promoType || "OFFER",
      isActive: body.isActive !== false,
    },
  });
  emitRealtimeEvent("settings:updated");
  return NextResponse.json({ promotion }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  if (body.kind === "BANNER") {
    const banner = await prisma.banner.update({
      where: { id: body.id },
      data: { isActive: Boolean(body.isActive), ...(body.title ? { title: String(body.title) } : {}) },
    });
    return NextResponse.json({ banner });
  }
  const promotion = await prisma.promotion.update({
    where: { id: body.id },
    data: { isActive: Boolean(body.isActive), ...(body.title ? { title: String(body.title) } : {}) },
  });
  return NextResponse.json({ promotion });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  const kind = req.nextUrl.searchParams.get("kind");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  if (kind === "BANNER") await prisma.banner.delete({ where: { id } });
  else await prisma.promotion.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
