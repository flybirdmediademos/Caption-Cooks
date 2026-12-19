"use client";

import React, { useEffect, useState } from "react";
import { MapPin, Phone, Mail, Clock, Send } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { useApp } from "@/components/providers";

export default function ContactPage() {
  const { toast } = useApp();
  const [s, setS] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => setS(d.settings || {}));
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    toast("Enquiry recorded in demo mode! Thank you for reaching out.", "success");
    setName("");
    setPhone("");
    setMessage("");
  };

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">Get in Touch</p>
        <h1 className="mt-1 font-display text-4xl font-bold">Contact {s.brandName || "Caption Cook"}</h1>
        <p className="mt-2 text-sm text-[#a8a298]">
          Business contact numbers, exact street address, and hours are editable in Admin → Restaurant Settings.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div className="space-y-4 rounded-3xl border border-white/8 bg-[#141419] p-7">
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#e06120] mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#c9a255]">Location</div>
                <div className="text-sm text-[#f7f3eb] mt-0.5">{s.address || "Editable in Admin Settings — Warangal, Telangana"}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="h-5 w-5 text-[#e06120] mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#c9a255]">Phone</div>
                <div className="text-sm text-[#f7f3eb] mt-0.5">{s.phone || "Configure in Admin Settings"}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-[#e06120] mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#c9a255]">Email</div>
                <div className="text-sm text-[#f7f3eb] mt-0.5">{s.email || "contact@captioncook.demo"}</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-[#e06120] mt-0.5" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#c9a255]">Operating Hours</div>
                <div className="text-sm text-[#f7f3eb] mt-0.5">{s.operatingHours || "Configure in Admin Settings"}</div>
              </div>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4 rounded-3xl border border-white/8 bg-[#141419] p-7">
            <h2 className="font-display text-2xl font-bold">Send an Enquiry</h2>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-3 text-sm focus:border-[#e06120] focus:outline-none"
            />
            <input
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Mobile Number / Email"
              className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-3 text-sm focus:border-[#e06120] focus:outline-none"
            />
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Catering, bulk biryani order, or feedback..."
              className="w-full rounded-xl border border-white/10 bg-[#0d0d11] px-4 py-3 text-sm focus:border-[#e06120] focus:outline-none"
            />
            <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#e06120] px-6 py-3 text-sm font-bold text-white hover:bg-[#f0732d]">
              <Send className="h-4 w-4" /> Send Message
            </button>
          </form>
        </div>
      </div>
    </StorefrontShell>
  );
}
