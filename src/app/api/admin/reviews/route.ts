import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const reviews = await prisma.review.findMany({
    include: { menuItem: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ reviews });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const { id, isApproved } = await req.json();
  const review = await prisma.review.update({
    where: { id },
    data: { isApproved: Boolean(isApproved) },
  });
  return NextResponse.json({ review });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.review.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
