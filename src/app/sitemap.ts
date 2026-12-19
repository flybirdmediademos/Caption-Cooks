import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const routes = [
    "",
    "/menu",
    "/offers",
    "/about",
    "/contact",
    "/track",
    "/policies/privacy",
    "/policies/terms",
    "/policies/cancellation",
    "/policies/delivery",
  ];
  return routes.map((r) => ({
    url: `${baseUrl}${r}`,
    lastModified: new Date(),
    changeFrequency: r === "" || r === "/menu" ? "daily" : "monthly",
    priority: r === "" ? 1 : r === "/menu" ? 0.9 : 0.6,
  }));
}
