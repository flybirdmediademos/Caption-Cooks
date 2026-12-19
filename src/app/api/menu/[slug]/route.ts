import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const item = await prisma.menuItem.findFirst({
      where: { OR: [{ slug }, { id: slug }] },
      include: {
        category: true,
        variations: { orderBy: { sortOrder: "asc" } },
        addonLinks: { include: { addon: true } },
        reviews: { where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    if (!item) return NextResponse.json({ error: "Food item not found" }, { status: 404 });

    const recommended = await prisma.menuItem.findMany({
      where: {
        id: { not: item.id },
        isAvailable: true,
        OR: [{ categoryId: item.categoryId }, { isBestseller: true }],
      },
      include: {
        category: { select: { name: true, slug: true } },
        variations: { orderBy: { sortOrder: "asc" } },
        addonLinks: { include: { addon: true } },
      },
      take: 4,
    });

    return NextResponse.json({ item, recommended });
  } catch (err) {
    console.error("Menu item detail error:", err);
    return NextResponse.json({ error: "Failed to load food item." }, { status: 500 });
  }
}
