import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { StorefrontShell } from "@/components/storefront-shell";

export default function PolicyPage() {
  const { slug } = useParams();
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/api/admin/settings").then((r) => r.json()).then((d) => setS(d.settings || {})).catch(() => {});
  }, []);

  const map: Record<string, { title: string; content: string }> = {
    privacy: { title: "Privacy Policy", content: s.privacyPolicy || "Update in Admin Settings." },
    terms: { title: "Terms & Conditions", content: s.termsConditions || "Update in Admin Settings." },
    cancellation: { title: "Cancellation & Refund Policy", content: s.cancellationPolicy || "Update in Admin Settings." },
    delivery: { title: "Delivery Policy", content: s.deliveryPolicy || "Update in Admin Settings." },
  };
  const page = map[slug || "privacy"] || map.privacy;

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">{s.brandName || "Caption Cook"} Policies</p>
        <h1 className="mt-2 font-display text-4xl font-bold">{page.title}</h1>
        <div className="mt-8 rounded-2xl border border-white/8 bg-[#141419] p-7 text-sm leading-relaxed text-[#d5cfc4] whitespace-pre-line">
          {page.content}
        </div>
      </div>
    </StorefrontShell>
  );
}
