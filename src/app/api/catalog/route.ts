import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAllSettings } from "@/lib/settings";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const category = sp.get("category");
    const search = sp.get("search")?.trim();
    const veg = sp.get("veg");
    const badge = sp.get("badge");
    const sort = sp.get("sort");

    const where: Record<string, unknown> = {};
    if (category && category !== "all") {
      where.category = { slug: category };
    }
    if (veg === "true" || veg === "veg") {
      where.isVeg = true;
    } else if (veg === "false" || veg === "nonveg") {
      where.isVeg = false;
    }
    if (badge === "bestseller") where.isBestseller = true;
    if (badge === "chef") where.isChefSpecial = true;
    if (badge === "trending") where.isTrending = true;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { description: { contains: search } },
        { subcategory: { contains: search } },
        { category: { name: { contains: search } } },
      ];
    }

    let orderBy: Record<string, string>[] = [{ isBestseller: "desc" }, { rating: "desc" }];
    if (sort === "price_asc") orderBy = [{ regularPrice: "asc" }];
    if (sort === "price_desc") orderBy = [{ regularPrice: "desc" }];
    if (sort === "rating") orderBy = [{ rating: "desc" }];
    if (sort === "prep") orderBy = [{ prepTimeMinutes: "asc" }];

    const [categories, items, banners, promotions, coupons, reviews, deliveryAreas, settings] =
      await Promise.all([
        prisma.category.findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: { _count: { select: { items: true } } },
        }),
        prisma.menuItem.findMany({
          where,
          orderBy,
          include: {
            category: { select: { id: true, name: true, slug: true } },
            variations: { orderBy: { sortOrder: "asc" } },
            addonLinks: { include: { addon: true } },
          },
        }),
        prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
        prisma.promotion.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" } }),
        prisma.coupon.findMany({
          where: { isActive: true, OR: [{ validUntil: null }, { validUntil: { gt: new Date() } }] },
          orderBy: { createdAt: "desc" },
        }),
        prisma.review.findMany({
          where: { isApproved: true },
          orderBy: { createdAt: "desc" },
          take: 12,
        }),
        prisma.deliveryArea.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
        getAllSettings(),
      ]);

    return NextResponse.json({
      categories,
      items,
      banners,
      promotions,
      coupons,
      reviews,
      deliveryAreas,
      settings,
    });
  } catch (err) {
    console.error("Catalog API error:", err);
    return NextResponse.json({ error: "Failed to load catalog." }, { status: 500 });
  }
}
