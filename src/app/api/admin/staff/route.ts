import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, hashPassword, logAudit, unauthorizedResponse } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const [staff, roles] = await Promise.all([
    prisma.user.findMany({
      where: { role: { name: { not: "CUSTOMER" } } },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        isDemo: true,
        lastLoginAt: true,
        role: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.role.findMany({ orderBy: { name: "asc" } }),
  ]);

  return NextResponse.json({ staff, roles });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const { name, email, phone, password, roleId } = await req.json();
  const created = await prisma.user.create({
    data: {
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: phone ? String(phone).trim() : null,
      passwordHash: hashPassword(String(password || "Staff@123")),
      roleId: String(roleId),
    },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
  await logAudit({ user, action: "CREATE_STAFF", entity: "USER", entityId: created.id, details: { email: created.email } });
  return NextResponse.json({ staff: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const { id, isActive, roleId } = await req.json();
  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      ...(roleId ? { roleId: String(roleId) } : {}),
    },
    select: { id: true, isActive: true, role: true },
  });
  return NextResponse.json({ staff: updated });
}
