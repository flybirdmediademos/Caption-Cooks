import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { forbiddenResponse, getSessionUser, unauthorizedResponse } from "@/lib/auth";
import { createKotPrintJob } from "@/lib/services";
import { emitRealtimeEvent } from "@/lib/events";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "KITCHEN_STAFF"].includes(user.roleName)) {
    return forbiddenResponse();
  }
  const jobs = await prisma.printJob.findMany({
    include: { order: { select: { orderNumber: true, status: true, orderType: true } } },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
  return NextResponse.json({ printJobs: jobs });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (!["SUPER_ADMIN", "KITCHEN_STAFF"].includes(user.roleName)) {
    return forbiddenResponse();
  }
  try {
    const body = await req.json();
    const { action, orderId, jobId, paperWidth, simulateFailure } = body;

    if (action === "RETRY" && jobId) {
      const updated = await prisma.printJob.update({
        where: { id: jobId },
        data: {
          status: "PRINTED",
          attempts: { increment: 1 },
          errorMessage: null,
          printedBy: user.name,
          printedAt: new Date(),
        },
      });
      emitRealtimeEvent("print:updated", { orderId: updated.orderId });
      return NextResponse.json({ printJob: updated });
    }

    if (action === "TEST") {
      const latestOrder = await prisma.order.findFirst({ orderBy: { createdAt: "desc" } });
      if (!latestOrder) return NextResponse.json({ error: "No order available for test print." }, { status: 400 });
      const res = await createKotPrintJob(latestOrder.id, {
        isReprint: true,
        triggeredBy: `TEST_PRINT (${user.name})`,
        paperWidth: paperWidth === "58mm" ? "58mm" : "80mm",
        simulateFailure: Boolean(simulateFailure),
      });
      return NextResponse.json(res);
    }

    if (!orderId) return NextResponse.json({ error: "orderId required." }, { status: 400 });
    const res = await createKotPrintJob(orderId, {
      isReprint: action === "REPRINT",
      triggeredBy: user.name,
      paperWidth: paperWidth === "58mm" ? "58mm" : "80mm",
      simulateFailure: Boolean(simulateFailure),
    });
    return NextResponse.json(res);
  } catch (err) {
    console.error("Print job error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Print action failed." }, { status: 500 });
  }
}
