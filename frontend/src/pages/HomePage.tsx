import { useEffect, useState } from "react";
import { HomeClient } from "@/components/home-client";

export default function HomePage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/catalog", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("Could not connect to PHP/MySQL backend (/api/catalog). Check api/.env.php and database/seed.sql.");
        return r.json();
      })
      .then(setData)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <div className="min-h-screen bg-[#0c0c0e] text-[#f7f3eb] flex items-center justify-center p-6 text-center">
        <div className="max-w-lg rounded-2xl border border-amber-500/30 bg-[#15151a] p-8 space-y-3">
          <h1 className="font-display text-2xl font-bold text-[#e3c278]">Database Setup Needed</h1>
          <p className="text-sm text-[#d5cfc4]">{err}</p>
          <p className="text-xs text-[#a8a298]">
            Import <code>database/schema.sql</code> and <code>database/seed.sql</code> in Hostinger phpMyAdmin, then copy <code>api/.env.example.php</code> to <code>api/.env.php</code> with your MySQL credentials.
          </p>
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="min-h-screen bg-[#0c0c0e] flex items-center justify-center text-[#c9a255] font-display text-xl">Loading Caption Cook...</div>;
  }

  return (
    <HomeClient
      categories={(data.categories || []) as never}
      items={(data.items || []) as never}
      banners={(data.banners || []) as never}
      promotions={(data.promotions || []) as never}
      coupons={(data.coupons || []) as never}
      reviews={(data.reviews || []) as never}
      deliveryAreas={(data.deliveryAreas || []) as never}
      settings={(data.settings || {}) as never}
    />
  );
}
