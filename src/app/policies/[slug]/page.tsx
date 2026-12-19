import { notFound } from "next/navigation";
import { StorefrontShell } from "@/components/storefront-shell";
import { getAllSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = await getAllSettings();

  const map: Record<string, { title: string; content: string }> = {
    privacy: { title: "Privacy Policy", content: s.privacyPolicy },
    terms: { title: "Terms & Conditions", content: s.termsConditions },
    cancellation: { title: "Cancellation & Refund Policy", content: s.cancellationPolicy },
    delivery: { title: "Delivery Policy", content: s.deliveryPolicy },
  };

  const page = map[slug];
  if (!page) notFound();

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
          {s.brandName} Policies
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold">{page.title}</h1>
        <div className="mt-8 rounded-2xl border border-white/8 bg-[#141419] p-7 text-sm leading-relaxed text-[#d5cfc4] whitespace-pre-line">
          {page.content}
        </div>
        <p className="mt-4 text-xs text-[#787268]">
          All policy copy is editable in Admin → Website Content & Policies.
        </p>
      </div>
    </StorefrontShell>
  );
}
