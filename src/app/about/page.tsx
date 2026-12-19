import { StorefrontShell } from "@/components/storefront-shell";
import { getAllSettings } from "@/lib/settings";
import Link from "next/link";
import { Flame, ChefHat, ShieldCheck, Award } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const s = await getAllSettings();
  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-14">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
              Our Story • {s.city}, {s.state}
            </p>
            <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl">
              About {s.brandName}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#d5cfc4]">{s.aboutStory}</p>
            <p className="mt-3 text-sm leading-relaxed text-[#a8a298]">{s.ownerBio}</p>
            <div className="mt-6 flex gap-3">
              <Link href="/menu" className="rounded-full bg-[#e06120] px-6 py-3 text-sm font-bold text-white hover:bg-[#f0732d]">
                Explore Menu
              </Link>
              <Link href="/contact" className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold hover:border-[#c9a255]">
                Contact Us
              </Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl border border-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/about-kitchen.jpg" alt="Caption Cook kitchen" className="h-full w-full object-cover" />
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Flame, title: "Slow Dum Tradition", text: "Authentic handi cooking preserving saffron aroma & tender meat juices." },
            { icon: ChefHat, title: "Led by Laxman", text: "Hands-on culinary leadership focused on consistency & Warangal warmth." },
            { icon: Award, title: "Quality Ingredients", text: "Aged basmati, fresh daily produce, and house-roasted spice masalas." },
            { icon: ShieldCheck, title: "Modern Platform", text: "Live kitchen tracking, clean invoicing, and instant order transparency." },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div key={c.title} className="rounded-2xl border border-white/8 bg-[#141419] p-6">
                <Icon className="h-6 w-6 text-[#e06120] mb-3" />
                <h3 className="font-display text-lg font-bold">{c.title}</h3>
                <p className="mt-1.5 text-xs text-[#a8a298] leading-relaxed">{c.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </StorefrontShell>
  );
}
