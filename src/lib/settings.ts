import { prisma } from "@/lib/prisma";

export interface RestaurantConfig {
  brandName: string;
  tagline: string;
  ownerName: string;
  city: string;
  state: string;
  country: string;
  currency: string;
  timezone: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  operatingHours: string;
  aboutStory: string;
  ownerBio: string;
  gstPct: number;
  packagingFee: number;
  defaultMinOrderValue: number;
  deliveryPaused: boolean;
  deliveryPauseMessage: string;
  autoPrintKot: boolean;
  printerPaperWidth: "58mm" | "80mm";
  printerTarget: string;
  printCopies: number;
  deliverySelectionMode: "LOWEST_COST" | "FASTEST" | "BALANCED" | "MANUAL";
  autoAssignDeliveryOnReady: boolean;
  socialInstagram: string;
  socialFacebook: string;
  socialYoutube: string;
  seoTitle: string;
  seoDescription: string;
  logoUrl: string;
  footerNote: string;
  privacyPolicy: string;
  termsConditions: string;
  cancellationPolicy: string;
  deliveryPolicy: string;
}

export const DEFAULT_CONFIG: RestaurantConfig = {
  brandName: "Caption Cook",
  tagline: "Good Food. Great Mood.",
  ownerName: "Laxman",
  city: "Warangal",
  state: "Telangana",
  country: "India",
  currency: "INR",
  timezone: "Asia/Kolkata",
  address: "Editable in Admin Settings — Warangal, Telangana (Demo Location)",
  phone: "Configure in Admin Settings",
  whatsapp: "919391215674",
  email: "contact@captioncook.demo",
  operatingHours: "Configure in Admin Settings (e.g., 11:30 AM – 11:00 PM)",
  aboutStory:
    "Born from a deep love for authentic Telangana and Hyderabadi flavours, Caption Cook brings slow-cooked dum biryanis, smoky tandoori classics, bold Indo-Chinese plates, and warm family hospitality straight to your table in Warangal.",
  ownerBio:
    "Founded by Laxman with a single promise — Good Food. Great Mood. Every spice blend is freshly roasted, every handi is sealed for slow dum cooking, and every order is packed with care.",
  gstPct: 5,
  packagingFee: 20,
  defaultMinOrderValue: 199,
  deliveryPaused: false,
  deliveryPauseMessage: "Delivery services are temporarily paused. Please check back shortly.",
  autoPrintKot: true,
  printerPaperWidth: "80mm",
  printerTarget: "SIMULATED_KITCHEN_1",
  printCopies: 1,
  deliverySelectionMode: "BALANCED",
  autoAssignDeliveryOnReady: false,
  socialInstagram: "",
  socialFacebook: "",
  socialYoutube: "",
  seoTitle: "Caption Cook — Good Food. Great Mood. | Warangal Food Ordering",
  seoDescription:
    "Order authentic Hyderabadi Dum Biryani, Tandoori Starters, Indian Curries, Chinese & Family Combos online from Caption Cook, Warangal.",
  logoUrl: "",
  footerNote: "Demo storefront — edit real business contact details, address, and hours in Admin → Restaurant Settings.",
  privacyPolicy:
    "Caption Cook respects your privacy. We collect only the information required to fulfill orders, save delivery preferences, and provide customer support. Update this policy in Admin → Website Content before going live.",
  termsConditions:
    "Orders placed through Caption Cook are subject to item availability, delivery zone serviceability, and applicable taxes. In demo mode, no real payments or deliveries are executed.",
  cancellationPolicy:
    "Orders may be cancelled before the kitchen starts preparation. Refunds for eligible prepaid cancellations are processed back to the original payment method within 5–7 business days. Configure exact terms in Admin Settings.",
  deliveryPolicy:
    "We currently serve configured areas across Warangal, Hanamkonda, and Kazipet. Delivery charges and estimated times depend on area, distance, and order value. Configure zones in Admin → Delivery Areas.",
};

export async function getAllSettings(): Promise<RestaurantConfig> {
  const rows = await prisma.setting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const num = (k: string, fb: number) => {
    const v = map.get(k);
    if (v === undefined) return fb;
    const n = Number(v);
    return Number.isFinite(n) ? n : fb;
  };
  const bool = (k: string, fb: boolean) => {
    const v = map.get(k);
    if (v === undefined) return fb;
    return v === "true" || v === "1";
  };
  const str = (k: string, fb: string) => map.get(k) ?? fb;

  return {
    brandName: str("brandName", DEFAULT_CONFIG.brandName),
    tagline: str("tagline", DEFAULT_CONFIG.tagline),
    ownerName: str("ownerName", DEFAULT_CONFIG.ownerName),
    city: str("city", DEFAULT_CONFIG.city),
    state: str("state", DEFAULT_CONFIG.state),
    country: str("country", DEFAULT_CONFIG.country),
    currency: str("currency", DEFAULT_CONFIG.currency),
    timezone: str("timezone", DEFAULT_CONFIG.timezone),
    address: str("address", DEFAULT_CONFIG.address),
    phone: str("phone", DEFAULT_CONFIG.phone),
    whatsapp: str("whatsapp", DEFAULT_CONFIG.whatsapp),
    email: str("email", DEFAULT_CONFIG.email),
    operatingHours: str("operatingHours", DEFAULT_CONFIG.operatingHours),
    aboutStory: str("aboutStory", DEFAULT_CONFIG.aboutStory),
    ownerBio: str("ownerBio", DEFAULT_CONFIG.ownerBio),
    gstPct: num("gstPct", DEFAULT_CONFIG.gstPct),
    packagingFee: num("packagingFee", DEFAULT_CONFIG.packagingFee),
    defaultMinOrderValue: num("defaultMinOrderValue", DEFAULT_CONFIG.defaultMinOrderValue),
    deliveryPaused: bool("deliveryPaused", DEFAULT_CONFIG.deliveryPaused),
    deliveryPauseMessage: str("deliveryPauseMessage", DEFAULT_CONFIG.deliveryPauseMessage),
    autoPrintKot: bool("autoPrintKot", DEFAULT_CONFIG.autoPrintKot),
    printerPaperWidth: (str("printerPaperWidth", DEFAULT_CONFIG.printerPaperWidth) === "58mm" ? "58mm" : "80mm"),
    printerTarget: str("printerTarget", DEFAULT_CONFIG.printerTarget),
    printCopies: num("printCopies", DEFAULT_CONFIG.printCopies),
    deliverySelectionMode: (["LOWEST_COST", "FASTEST", "BALANCED", "MANUAL"].includes(
      str("deliverySelectionMode", DEFAULT_CONFIG.deliverySelectionMode)
    )
      ? str("deliverySelectionMode", DEFAULT_CONFIG.deliverySelectionMode)
      : "BALANCED") as RestaurantConfig["deliverySelectionMode"],
    autoAssignDeliveryOnReady: bool("autoAssignDeliveryOnReady", DEFAULT_CONFIG.autoAssignDeliveryOnReady),
    socialInstagram: str("socialInstagram", DEFAULT_CONFIG.socialInstagram),
    socialFacebook: str("socialFacebook", DEFAULT_CONFIG.socialFacebook),
    socialYoutube: str("socialYoutube", DEFAULT_CONFIG.socialYoutube),
    seoTitle: str("seoTitle", DEFAULT_CONFIG.seoTitle),
    seoDescription: str("seoDescription", DEFAULT_CONFIG.seoDescription),
    logoUrl: str("logoUrl", DEFAULT_CONFIG.logoUrl),
    footerNote: str("footerNote", DEFAULT_CONFIG.footerNote),
    privacyPolicy: str("privacyPolicy", DEFAULT_CONFIG.privacyPolicy),
    termsConditions: str("termsConditions", DEFAULT_CONFIG.termsConditions),
    cancellationPolicy: str("cancellationPolicy", DEFAULT_CONFIG.cancellationPolicy),
    deliveryPolicy: str("deliveryPolicy", DEFAULT_CONFIG.deliveryPolicy),
  };
}

export async function updateSettingsBulk(
  entries: Record<string, string | number | boolean>,
  group = "GENERAL"
) {
  await prisma.$transaction(
    Object.entries(entries).map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        update: { value: String(value), group },
        create: { key, value: String(value), group },
      })
    )
  );
}
