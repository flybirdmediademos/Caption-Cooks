import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { emitRealtimeEvent } from "@/lib/events";

export async function GET() {
  const categories = await prisma.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { items: true } } },
  });
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  const category = await prisma.category.create({
    data: {
      name: String(body.name).trim(),
      slug: slugify(String(body.name)),
      description: body.description || null,
      imageUrl: body.imageUrl || "/images/dishes/chicken-dum-biryani.jpg",
      sortOrder: Number(body.sortOrder || 0),
      isActive: body.isActive !== false,
      isFeatured: Boolean(body.isFeatured),
    },
  });
  emitRealtimeEvent("menu:updated");
  return NextResponse.json({ category }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const { id, ...rest } = await req.json();
  const category = await prisma.category.update({
    where: { id },
    data: {
      ...(rest.name !== undefined ? { name: String(rest.name).trim() } : {}),
      ...(rest.description !== undefined ? { description: rest.description } : {}),
      ...(rest.imageUrl !== undefined ? { imageUrl: rest.imageUrl } : {}),
      ...(rest.isActive !== undefined ? { isActive: Boolean(rest.isActive) } : {}),
      ...(rest.isFeatured !== undefined ? { isFeatured: Boolean(rest.isFeatured) } : {}),
      ...(rest.sortOrder !== undefined ? { sortOrder: Number(rest.sortOrder) } : {}),
    },
  });
  emitRealtimeEvent("menu:updated");
  return NextResponse.json({ category });
}
