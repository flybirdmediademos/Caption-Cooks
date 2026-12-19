import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const addons = await prisma.addon.findMany({ orderBy: { category: "asc" } });
  return NextResponse.json({ addons });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  const addon = await prisma.addon.create({
    data: {
      name: String(body.name).trim(),
      category: String(body.category || "Extra"),
      price: Number(body.price || 30),
      isVeg: body.isVeg !== false,
      isAvailable: body.isAvailable !== false,
    },
  });
  return NextResponse.json({ addon }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const { id, ...rest } = await req.json();
  const addon = await prisma.addon.update({
    where: { id },
    data: {
      ...(rest.name !== undefined ? { name: String(rest.name).trim() } : {}),
      ...(rest.price !== undefined ? { price: Number(rest.price) } : {}),
      ...(rest.isAvailable !== undefined ? { isAvailable: Boolean(rest.isAvailable) } : {}),
    },
  });
  return NextResponse.json({ addon });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.addon.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
