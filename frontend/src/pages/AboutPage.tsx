import { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, ChefHat, ShieldCheck, Award } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";

export default function AboutPage() {
  const [s, setS] = useState<Record<string, string>>({});
  useEffect(() => {
    fetch("/api/admin/settings").then((r) => r.json()).then((d) => setS(d.settings || {})).catch(() => {});
  }, []);

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-14">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">Our Story • {s.city || "Warangal"}, {s.state || "Telangana"}</p>
            <h1 className="mt-2 font-display text-4xl font-bold sm:text-5xl">About {s.brandName || "Caption Cook"}</h1>
            <p className="mt-4 text-base leading-relaxed text-[#d5cfc4]">{s.aboutStory || "Authentic Telangana & Hyderabadi flavours crafted fresh daily."}</p>
            <p className="mt-3 text-sm leading-relaxed text-[#a8a298]">{s.ownerBio || "Founded by Laxman with one promise — Good Food. Great Mood."}</p>
            <div className="mt-6 flex gap-3">
              <Link href="/menu" className="rounded-full bg-[#e06120] px-6 py-3 text-sm font-bold text-white hover:bg-[#f0732d]">Explore Menu</Link>
              <Link href="/contact" className="rounded-full border border-white/15 px-6 py-3 text-sm font-semibold hover:border-[#c9a255]">Contact Us</Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-3xl border border-white/10">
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
