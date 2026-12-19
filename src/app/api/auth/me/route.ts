import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, getSessionUser, hashPassword, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ user: null });
  return NextResponse.json({ user });
}

const patchSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  phone: z.string().min(10).max(15).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).optional(),
});

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  try {
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const data: Record<string, unknown> = {};
    if (parsed.data.name) data.name = parsed.data.name.trim();
    if (parsed.data.phone) data.phone = parsed.data.phone.trim();
    if (parsed.data.newPassword) data.passwordHash = hashPassword(parsed.data.newPassword);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
      include: { role: true },
    });
    return NextResponse.json({
      user: {
        id: updated.id,
        email: updated.email,
        phone: updated.phone,
        name: updated.name,
        roleName: updated.role.name,
        roleDisplayName: updated.role.displayName,
        isDemo: updated.isDemo,
      },
    });
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Could not update profile." }, { status: 400 });
  }
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.isDemo && user.roleName !== "CUSTOMER") {
    return NextResponse.json({ error: "Demo staff accounts cannot be deleted." }, { status: 400 });
  }
  await prisma.session.updateMany({ where: { userId: user.id }, data: { revokedAt: new Date() } });
  await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
  const res = NextResponse.json({ ok: true, message: "Account deactivated." });
  return clearSessionCookie(res);
}
