import { NextRequest, NextResponse } from "next/server";
import { forbiddenResponse, getSessionUser, logAudit, unauthorizedResponse } from "@/lib/auth";
import { getAllSettings, updateSettingsBulk } from "@/lib/settings";
import { emitRealtimeEvent } from "@/lib/events";

export async function GET() {
  const settings = await getAllSettings();
  return NextResponse.json({
    settings,
    integrations: {
      paymentMode: process.env.PAYMENT_MODE || "demo",
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      deliveryMode: process.env.DELIVERY_MODE || "demo",
      notificationMode: process.env.NOTIFICATION_MODE || "demo",
      whatsappConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN),
      msg91Configured: Boolean(process.env.MSG91_AUTH_KEY),
      printMode: process.env.PRINT_MODE || "demo",
      printBridgeUrl: process.env.PRINT_BRIDGE_URL || "",
      googleMapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return unauthorizedResponse();
  if (user.roleName !== "SUPER_ADMIN") return forbiddenResponse();
  const body = await req.json();
  const group = String(body.group || "GENERAL");
  const entries = body.settings || {};
  await updateSettingsBulk(entries, group);
  await logAudit({ user, action: "UPDATE_SETTINGS", entity: "SETTING", details: { group, keys: Object.keys(entries) } });
  emitRealtimeEvent("settings:updated");
  const updated = await getAllSettings();
  return NextResponse.json({ settings: updated });
}
