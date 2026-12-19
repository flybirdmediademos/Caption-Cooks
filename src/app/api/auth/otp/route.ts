import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { attachSessionCookie, createSession, hashOtp } from "@/lib/auth";
import { sendDirectNotification } from "@/lib/services";
import { isDemoMode } from "@/lib/utils";

const sendSchema = z.object({
  action: z.literal("SEND"),
  target: z.string().min(5),
  purpose: z.enum(["LOGIN", "RESET_PASSWORD"]).default("LOGIN"),
});

const verifySchema = z.object({
  action: z.literal("VERIFY"),
  target: z.string().min(5),
  code: z.string().length(6),
  purpose: z.enum(["LOGIN", "RESET_PASSWORD"]).default("LOGIN"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body?.action === "SEND") {
      const parsed = sendSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Enter valid email or phone." }, { status: 400 });
      const target = parsed.data.target.trim().toLowerCase();
      const user = await prisma.user.findFirst({
        where: { OR: [{ email: target }, { phone: parsed.data.target.trim() }] },
      });
      const otp = String(crypto.randomInt(100000, 999999));
      await prisma.otpCode.create({
        data: {
          userId: user?.id ?? null,
          target,
          codeHash: hashOtp(otp),
          purpose: parsed.data.purpose,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      });
      await sendDirectNotification({
        channel: "SMS",
        eventKey: "OTP_LOGIN",
        recipient: target,
        vars: { otp },
        fallbackBody: "Your Caption Cook OTP is {{otp}}. Valid for 5 minutes.",
      });
      return NextResponse.json({
        sent: true,
        isSimulated: true,
        message: isDemoMode()
          ? `Simulated OTP logged in Admin → Notification Logs. Demo OTP: ${otp}`
          : "OTP sent to your registered contact.",
        ...(isDemoMode() ? { demoOtp: otp } : {}),
      });
    }

    if (body?.action === "VERIFY") {
      const parsed = verifySchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: "Enter the 6-digit OTP." }, { status: 400 });
      const target = parsed.data.target.trim().toLowerCase();
      const record = await prisma.otpCode.findFirst({
        where: {
          target,
          purpose: parsed.data.purpose,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });
      if (!record || record.codeHash !== hashOtp(parsed.data.code)) {
        return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 400 });
      }
      await prisma.otpCode.update({ where: { id: record.id }, data: { usedAt: new Date() } });
      if (!record.userId) {
        return NextResponse.json({ error: "No account linked to this contact. Please register." }, { status: 404 });
      }
      const user = await prisma.user.findUnique({
        where: { id: record.userId },
        include: { role: true },
      });
      if (!user || !user.isActive) {
        return NextResponse.json({ error: "Account inactive." }, { status: 403 });
      }
      const { token, expiresAt } = await createSession(user.id, { userAgent: req.headers.get("user-agent") });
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
    }

    return NextResponse.json({ error: "Invalid OTP action." }, { status: 400 });
  } catch (err) {
    console.error("OTP error:", err);
    return NextResponse.json({ error: "OTP request failed." }, { status: 500 });
  }
}
