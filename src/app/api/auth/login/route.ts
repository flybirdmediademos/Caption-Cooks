import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { attachSessionCookie, createSession, logAudit, verifyPassword } from "@/lib/auth";

const loginSchema = z.object({
  identifier: z.string().min(3),
  password: z.string().min(4),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please enter valid email/phone and password." }, { status: 400 });
    }
    const idf = parsed.data.identifier.trim().toLowerCase();
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: idf }, { phone: parsed.data.identifier.trim() }],
      },
      include: { role: true },
    });
    if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }
    const { token, expiresAt } = await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: req.headers.get("x-forwarded-for") || "local",
    });
    await logAudit({
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        roleName: user.role.name,
        roleDisplayName: user.role.displayName,
        permissions: [],
        isActive: user.isActive,
        isDemo: user.isDemo,
      },
      action: "LOGIN",
      entity: "SESSION",
      details: { method: "password" },
    });
    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        roleName: user.role.name,
        roleDisplayName: user.role.displayName,
        isDemo: user.isDemo,
      },
    });
    return attachSessionCookie(res, token, expiresAt);
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
