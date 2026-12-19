import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Caption Cook — Good Food. Great Mood. | Warangal",
    template: "%s | Caption Cook",
  },
  description:
    "Order authentic Hyderabadi Dum Biryani, smoky tandoori kebabs, Telangana specials, Indo-Chinese & family combos online from Caption Cook, Warangal.",
  manifest: "/manifest.json",
  keywords: [
    "Caption Cook",
    "Warangal restaurant",
    "online food ordering Warangal",
    "Hyderabadi Dum Biryani Hanamkonda",
    "Kazipet food delivery",
  ],
  openGraph: {
    title: "Caption Cook — Good Food. Great Mood.",
    description:
      "Premium Indian & Telangana food ordering platform in Warangal. Crafted by Laxman.",
    type: "website",
    locale: "en_IN",
    siteName: "Caption Cook",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0c0e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${playfair.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-[#0c0c0e] text-[#f7f3eb] antialiased selection:bg-[#e06120]/30 selection:text-[#f7f3eb]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
