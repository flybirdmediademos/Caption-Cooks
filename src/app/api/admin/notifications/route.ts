import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { sendDirectNotification } from "@/lib/services";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const [templates, logs] = await Promise.all([
    prisma.notificationTemplate.findMany({ orderBy: [{ eventKey: "asc" }, { channel: "asc" }] }),
    prisma.notificationLog.findMany({
      include: { order: { select: { orderNumber: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return NextResponse.json({ templates, logs });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const { id, body, isEnabled } = await req.json();
  const tpl = await prisma.notificationTemplate.update({
    where: { id },
    data: {
      ...(body !== undefined ? { body: String(body) } : {}),
      ...(isEnabled !== undefined ? { isEnabled: Boolean(isEnabled) } : {}),
    },
  });
  return NextResponse.json({ template: tpl });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();

  const { channel, recipient, eventKey } = await req.json();
  await sendDirectNotification({
    channel: channel === "SMS" ? "SMS" : "WHATSAPP",
    eventKey: eventKey || "ORDER_CONFIRMED",
    recipient: recipient || "9000000004",
    vars: { customerName: "Test Guest", orderNumber: "CC-TEST-001", total: "₹499", eta: "30 mins", otp: "123456" },
    fallbackBody: "Test notification from Caption Cook admin dashboard (Simulated).",
  });
  return NextResponse.json({ ok: true, simulated: true });
}
