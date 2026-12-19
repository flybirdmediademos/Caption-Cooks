"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, MapPin, FileText, ArrowRight } from "lucide-react";
import { StorefrontShell } from "@/components/storefront-shell";
import { formatDateTimeIST, formatINR, ORDER_STATUS_LABELS } from "@/lib/utils";

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<{
    id: string;
    orderNumber: string;
    status: string;
    grandTotal: number;
    paymentMethod: string;
    paymentStatus: string;
    estimatedDeliveryMins: number;
    createdAt: string;
    items: { id: string; itemName: string; quantity: number; lineTotal: number }[];
  } | null>(null);

  useEffect(() => {
    fetch(`/api/orders/${orderNumber}`)
      .then((r) => r.json())
      .then((d) => setOrder(d.order || null));
  }, [orderNumber]);

  return (
    <StorefrontShell>
      <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 text-center">
        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
          <CheckCircle2 className="h-10 w-10" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c9a255]">
          Order Confirmed • Caption Cook
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold">Thank You for Your Order!</h1>
        <p className="mt-2 text-sm text-[#a8a298]">
          Order <strong className="text-[#f7f3eb]">{orderNumber}</strong> has been sent live to our admin & kitchen team.
        </p>

        {order && (
          <div className="mt-8 rounded-3xl border border-white/10 bg-[#15151a] p-6 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-4 text-xs">
              <div>
                <div className="text-[#787268]">Placed</div>
                <div className="font-semibold text-[#f7f3eb]">{formatDateTimeIST(order.createdAt)}</div>
              </div>
              <div>
                <div className="text-[#787268]">Status</div>
                <div className="font-bold text-[#e3c278]">{ORDER_STATUS_LABELS[order.status] || order.status}</div>
              </div>
              <div>
                <div className="text-[#787268]">Est. Time</div>
                <div className="font-semibold text-[#f7f3eb]">~{order.estimatedDeliveryMins} mins</div>
              </div>
              <div>
                <div className="text-[#787268]">Payment</div>
                <div className="font-semibold text-emerald-400">{order.paymentMethod} • {order.paymentStatus}</div>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              {order.items.map((i) => (
                <div key={i.id} className="flex justify-between text-[#d5cfc4]">
                  <span>{i.quantity}× {i.itemName}</span>
                  <span>{formatINR(i.lineTotal)}</span>
                </div>
              ))}
              <div className="border-t border-white/8 pt-3 flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="text-[#e3c278]">{formatINR(order.grandTotal)}</span>
              </div>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <Link
                href={`/track/${order.orderNumber}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e06120] py-3 text-sm font-bold text-white hover:bg-[#f0732d]"
              >
                <MapPin className="h-4 w-4" /> Track Live Order
              </Link>
              <a
                href={`/api/orders/${order.id}/invoice`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 text-sm font-semibold hover:border-[#c9a255]"
              >
                <FileText className="h-4 w-4" /> View Invoice
              </a>
            </div>
          </div>
        )}

        <Link href="/menu" className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-[#c9a255] hover:underline">
          Continue Exploring Menu <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </StorefrontShell>
  );
}
