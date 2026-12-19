import { prisma } from "@/lib/prisma";
import { getAllSettings } from "@/lib/settings";
import { HomeClient } from "@/components/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, items, banners, promotions, coupons, reviews, deliveryAreas, settings] =
    await Promise.all([
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { items: true } } },
      }),
      prisma.menuItem.findMany({
        where: { isAvailable: true },
        include: {
          category: { select: { name: true, slug: true } },
          variations: { orderBy: { sortOrder: "asc" } },
          addonLinks: { include: { addon: true } },
        },
        orderBy: [{ isBestseller: "desc" }, { rating: "desc" }],
      }),
      prisma.banner.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
      prisma.promotion.findMany({ where: { isActive: true }, orderBy: { createdAt: "desc" }, take: 3 }),
      prisma.coupon.findMany({ where: { isActive: true }, take: 4 }),
      prisma.review.findMany({ where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: 6 }),
      prisma.deliveryArea.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      getAllSettings(),
    ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: settings.brandName,
    slogan: settings.tagline,
    servesCuisine: ["Indian", "Hyderabadi", "Telangana", "Indo-Chinese", "Tandoori"],
    priceRange: "₹₹",
    address: {
      "@type": "PostalAddress",
      addressLocality: settings.city,
      addressRegion: settings.state,
      addressCountry: "IN",
    },
    founder: { "@type": "Person", name: settings.ownerName },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeClient
        categories={categories}
        items={items}
        banners={banners}
        promotions={promotions}
        coupons={coupons}
        reviews={reviews}
        deliveryAreas={deliveryAreas}
        settings={settings}
      />
    </>
  );
}
