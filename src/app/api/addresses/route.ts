import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, unauthorizedResponse } from "@/lib/auth";

const createSchema = z.object({
  label: z.string().min(1).max(30),
  recipient: z.string().min(2).max(80),
  phone: z.string().min(8).max(15),
  doorNo: z.string().min(1).max(80),
  street: z.string().min(2).max(120),
  area: z.string().min(2).max(80),
  landmark: z.string().max(120).optional().nullable(),
  city: z.string().default("Warangal"),
  state: z.string().default("Telangana"),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit pincode"),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  isDefault: z.boolean().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const addresses = await prisma.customerAddress.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  return NextResponse.json({ addresses });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid address" }, { status: 400 });
    }
    if (parsed.data.isDefault) {
      await prisma.customerAddress.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    const address = await prisma.customerAddress.create({
      data: {
        ...parsed.data,
        landmark: parsed.data.landmark ?? null,
        latitude: parsed.data.latitude ?? null,
        longitude: parsed.data.longitude ?? null,
        isDefault: Boolean(parsed.data.isDefault),
        userId: user.id,
      },
    });
    return NextResponse.json({ address }, { status: 201 });
  } catch (err) {
    console.error("Address create error:", err);
    return NextResponse.json({ error: "Could not save address." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Address ID required." }, { status: 400 });
  await prisma.customerAddress.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
