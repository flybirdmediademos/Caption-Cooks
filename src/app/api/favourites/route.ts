import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const favs = await prisma.favourite.findMany({
    where: { userId: user.id },
    include: {
      menuItem: {
        include: {
          category: { select: { name: true, slug: true } },
          variations: { orderBy: { sortOrder: "asc" } },
          addonLinks: { include: { addon: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ favourites: favs.map((f) => f.menuItem) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const { menuItemId } = await req.json();
  if (!menuItemId) return NextResponse.json({ error: "menuItemId required" }, { status: 400 });

  const existing = await prisma.favourite.findUnique({
    where: { userId_menuItemId: { userId: user.id, menuItemId } },
  });
  if (existing) {
    await prisma.favourite.delete({ where: { id: existing.id } });
    return NextResponse.json({ favourited: false });
  }
  await prisma.favourite.create({ data: { userId: user.id, menuItemId } });
  return NextResponse.json({ favourited: true });
}
