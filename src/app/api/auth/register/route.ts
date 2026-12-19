import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { attachSessionCookie, createSession, hashPassword } from "@/lib/auth";
import { sendDirectNotification } from "@/lib/services";

const schema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  phone: z.string().min(10).max(15),
  password: z.string().min(6).max(100),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details." },
        { status: 400 }
      );
    }
    const email = parsed.data.email.trim().toLowerCase();
    const phone = parsed.data.phone.trim();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email or mobile number already exists." },
        { status: 409 }
      );
    }
    const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
    if (!customerRole) {
      return NextResponse.json({ error: "Role configuration missing." }, { status: 500 });
    }
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name.trim(),
        email,
        phone,
        passwordHash: hashPassword(parsed.data.password),
        roleId: customerRole.id,
      },
      include: { role: true },
    });
    await sendDirectNotification({
      channel: "WHATSAPP",
      eventKey: "REGISTER",
      recipient: phone,
      vars: { customerName: user.name },
      fallbackBody: "Welcome to Caption Cook, {{customerName}}!",
    });
    const { token, expiresAt } = await createSession(user.id, {
      userAgent: req.headers.get("user-agent"),
    });
    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          name: user.name,
          roleName: user.role.name,
          roleDisplayName: user.role.displayName,
          isDemo: false,
        },
      },
      { status: 201 }
    );
    return attachSessionCookie(res, token, expiresAt);
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Registration failed." }, { status: 500 });
  }
}
