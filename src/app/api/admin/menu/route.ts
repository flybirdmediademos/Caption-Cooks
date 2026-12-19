import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, logAudit, unauthorizedResponse } from "@/lib/auth";
import { emitRealtimeEvent } from "@/lib/events";
import { slugify } from "@/lib/utils";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "STAFF"].includes(user.roleName)) return forbiddenResponse();

  const items = await prisma.menuItem.findMany({
    include: {
      category: true,
      variations: { orderBy: { sortOrder: "asc" } },
      addonLinks: { include: { addon: true } },
    },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  });
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const body = await req.json();
  const parsedStock =
    body.stockCount !== "" && body.stockCount != null ? Math.floor(Number(body.stockCount)) : null;
  if (parsedStock !== null && (!Number.isFinite(parsedStock) || parsedStock < 0)) {
    return NextResponse.json({ error: "Stock count cannot be negative." }, { status: 400 });
  }
  const slug = `${slugify(String(body.name))}-${Date.now().toString().slice(-4)}`;
  const item = await prisma.menuItem.create({
    data: {
      name: String(body.name).trim(),
      slug,
      description: String(body.description || "Freshly prepared at Caption Cook."),
      categoryId: String(body.categoryId),
      subcategory: body.subcategory || null,
      isVeg: Boolean(body.isVeg),
      regularPrice: Math.max(0, Number(body.regularPrice)),
      discountedPrice: body.discountedPrice ? Math.max(0, Number(body.discountedPrice)) : null,
      imageUrl: String(body.imageUrl || "/images/dishes/chicken-dum-biryani.jpg"),
      prepTimeMinutes: Number(body.prepTimeMinutes || 20),
      isAvailable: body.isAvailable !== false,
      stockCount: parsedStock,
      isBestseller: Boolean(body.isBestseller),
      isChefSpecial: Boolean(body.isChefSpecial),
      isTrending: Boolean(body.isTrending),
      variations: Array.isArray(body.variations)
        ? {
            create: body.variations.map((v: Record<string, unknown>, idx: number) => ({
              name: String(v.name),
              price: Number(v.price),
              discountedPrice: v.discountedPrice ? Number(v.discountedPrice) : null,
              servingInfo: String(v.servingInfo || ""),
              isDefault: idx === 0,
              sortOrder: idx,
            })),
          }
        : undefined,
    },
    include: { category: true, variations: true },
  });

  await logAudit({ user, action: "CREATE_MENU_ITEM", entity: "MENU_ITEM", entityId: item.id, details: { name: item.name } });
  emitRealtimeEvent("menu:updated", { data: { itemId: item.id } });
  return NextResponse.json({ item }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const body = await req.json();
  const { id, ...rest } = body;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const data: Record<string, unknown> = {};
  if (rest.name !== undefined) data.name = String(rest.name).trim();
  if (rest.description !== undefined) data.description = String(rest.description);
  if (rest.categoryId !== undefined) data.categoryId = String(rest.categoryId);
  if (rest.isVeg !== undefined) data.isVeg = Boolean(rest.isVeg);
  if (rest.regularPrice !== undefined) data.regularPrice = Number(rest.regularPrice);
  if (rest.discountedPrice !== undefined) data.discountedPrice = rest.discountedPrice ? Number(rest.discountedPrice) : null;
  if (rest.imageUrl !== undefined) data.imageUrl = String(rest.imageUrl);
  if (rest.prepTimeMinutes !== undefined) data.prepTimeMinutes = Number(rest.prepTimeMinutes);
  if (rest.isAvailable !== undefined) data.isAvailable = Boolean(rest.isAvailable);
  if (rest.stockCount !== undefined) {
    if (rest.stockCount === "" || rest.stockCount === null) {
      data.stockCount = null;
    } else {
      const sc = Math.floor(Number(rest.stockCount));
      if (!Number.isFinite(sc) || sc < 0) {
        return NextResponse.json({ error: "Stock count cannot be negative." }, { status: 400 });
      }
      data.stockCount = sc;
    }
  }
  if (rest.isBestseller !== undefined) data.isBestseller = Boolean(rest.isBestseller);
  if (rest.isChefSpecial !== undefined) data.isChefSpecial = Boolean(rest.isChefSpecial);
  if (rest.isTrending !== undefined) data.isTrending = Boolean(rest.isTrending);

  const item = await prisma.menuItem.update({
    where: { id },
    data,
    include: { category: true, variations: true },
  });

  await logAudit({ user, action: "UPDATE_MENU_ITEM", entity: "MENU_ITEM", entityId: id, details: rest });
  emitRealtimeEvent("menu:updated", { data: { itemId: id } });
  return NextResponse.json({ item });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.menuItem.delete({ where: { id } });
  await logAudit({ user, action: "DELETE_MENU_ITEM", entity: "MENU_ITEM", entityId: id });
  emitRealtimeEvent("menu:updated");
  return NextResponse.json({ ok: true });
}
