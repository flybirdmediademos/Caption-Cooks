import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { allowDemoLogin } from "@/lib/utils";
import { attachSessionCookie, createSession, logAudit } from "@/lib/auth";

const DEMO_ACCOUNTS: Record<string, string> = {
  SUPER_ADMIN: "admin@captioncook.demo",
  KITCHEN_STAFF: "kitchen@captioncook.demo",
  DELIVERY_MANAGER: "delivery@captioncook.demo",
  CUSTOMER: "customer@captioncook.demo",
};

const schema = z.object({
  role: z.enum(["SUPER_ADMIN", "KITCHEN_STAFF", "DELIVERY_MANAGER", "CUSTOMER"]),
});

export async function POST(req: NextRequest) {
  if (!allowDemoLogin()) {
    return NextResponse.json(
      { error: "Demo login is disabled in this environment." },
      { status: 403 }
    );
  }
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
    }
    const email = DEMO_ACCOUNTS[parsed.data.role];
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });
    if (!user || !user.isDemo || !user.isActive) {
      return NextResponse.json({ error: "Demo account not seeded." }, { status: 404 });
    }
    const { token, expiresAt } = await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
      ipAddress: "demo-login",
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
        isActive: true,
        isDemo: true,
      },
      action: "DEMO_LOGIN",
      entity: "SESSION",
      details: { role: parsed.data.role },
    });
    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        roleName: user.role.name,
        roleDisplayName: user.role.displayName,
        isDemo: true,
      },
    });
    return attachSessionCookie(res, token, expiresAt);
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json({ error: "Demo login failed." }, { status: 500 });
  }
}
