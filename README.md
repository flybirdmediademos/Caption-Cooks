# Caption Cook — Premium Restaurant Ordering & Management Platform

**Brand:** Caption Cook  
**Owner:** Laxman  
**Location:** Warangal, Telangana, India  
**Tagline:** *Good Food. Great Mood.*  
**Currency:** INR (₹) • **Time Zone:** `Asia/Kolkata`

A full-stack Next.js 16 (App Router) + TypeScript + Tailwind CSS + Prisma ORM restaurant ordering, kitchen display, KOT thermal printing, delivery aggregator, and admin management platform.

---

## Quick Start (Local Development)

```bash
npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

Visit `http://localhost:3000`.

### Database Persistence
- **Local demo default:** SQLite (`prisma/dev.db`) for zero-config persistence across page refreshes and server restarts.
- **Production PostgreSQL:** Update `provider = "postgresql"` in `prisma/schema.prisma`, set `DATABASE_URL` in `.env`, and run `npx prisma migrate deploy`.

---

## Demo Login Credentials (Development / Demo Only)

| Role | Login URL | Email | Password |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `/admin/login` | `admin@captioncook.demo` | `Admin@123` |
| **Kitchen Staff** | `/kitchen/login` | `kitchen@captioncook.demo` | `Kitchen@123` |
| **Delivery Manager** | `/delivery/login` | `delivery@captioncook.demo` | `Delivery@123` |
| **Customer** | `/login` | `customer@captioncook.demo` | `Customer@123` |

> **Security Note:** Set `ALLOW_DEMO_LOGIN=false` and `NEXT_PUBLIC_DEMO_MODE=false` in production before launch to disable one-click demo access and hide demo credentials.

---

## Architecture & Key Modules

1. **Customer Storefront (`/`, `/menu`, `/menu/[slug]`, `/offers`, `/about`, `/contact`, `/policies/*`)**
   - Cinematic charcoal, burnt-orange, ivory & gold design system with `Playfair Display` + `Plus Jakarta Sans`
   - Real photorealistic food imagery (13 bespoke generated assets + verified Wikimedia Commons photography stored locally in `public/images/`)
   - 13 categories, 47 seeded menu items with variations (`Single`, `Half`, `Full`, `Family Pack`), add-ons, spice levels, and cooking instructions
   - Mobile-first app-like experience with sticky bottom navigation & PWA manifest (`/manifest.json`)
2. **Server-Authoritative Cart & Checkout (`/cart`, `/checkout`, `/order-confirmation/[orderNumber]`)**
   - Prices, taxes (GST), packaging fees, discounts, coupons, and delivery fees are calculated authoritatively on the server via `src/lib/order-engine.ts`
   - Idempotency key support prevents duplicate order submissions
   - Razorpay-compatible HMAC-SHA256 verification architecture (`PAYMENT_MODE="demo"` by default)
3. **Live Real-Time Synchronization (`/api/events`)**
   - Server-Sent Events (SSE) push live order creations, kitchen transitions, KOT updates, and delivery tracking updates across Customer, Admin, Kitchen & Delivery dashboards
4. **Admin Suite (`/admin`)**
   - Collapsible sidebar with Dashboard KPIs & Recharts charts, Live Orders, All Orders, KOT Printing, Food Menu CRUD, Categories & Add-ons, Inventory, Customers CRM, Coupons & Banners, Delivery Areas & Partners, Payments & Refunds, Sales Reports (CSV + Print/PDF), Reviews moderation, WhatsApp/SMS Templates & Logs, Staff & Roles, Settings/Content/SEO/Integrations, and Audit Logs
5. **Kitchen Display System (`/kitchen`)**
   - 3-column live KDS (`Incoming`, `Preparing Now`, `Food Ready`), prep countdown timers, delayed alerts, fullscreen mode, and automatic/reprint KOT thermal ticket preview (58mm/80mm ESC/POS layout)
6. **Delivery Hub (`/delivery`)**
   - Provider-independent adapter architecture with 3 simulated local partners (`EcoFleet`, `FlashDrop`, `SwiftRider`)
   - Automatic selection modes: `LOWEST_COST`, `FASTEST`, `BALANCED`, and `MANUAL` override
   - Simulated rider progress & route visualizer at `/track/[orderNumber]`

---

## External Integrations (Demo vs. Live Modes)

Copy `.env.example` to `.env` and configure only after obtaining valid merchant accounts and verifying local serviceability:

- **Payments (`PAYMENT_MODE="live"`):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- **Delivery Aggregator (`DELIVERY_MODE="live"`):** Adapter hooks ready for Shiprocket Quick, Porter, Borzo (`SHIPROCKET_QUICK_API_KEY`, `PORTER_API_KEY`, `BORZO_API_TOKEN`, `DELIVERY_WEBHOOK_SECRET`)
- **Notifications (`NOTIFICATION_MODE="live"`):** WhatsApp Business Cloud API & MSG91 SMS/OTP (`WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `MSG91_AUTH_KEY`, `MSG91_SENDER_ID`, `MSG91_TEMPLATE_OTP`)
- **Thermal Kitchen Printing (`PRINT_MODE="bridge"` or `"network"`):** Configure `PRINT_BRIDGE_URL`, `PRINT_BRIDGE_TOKEN`, or `DEFAULT_PRINTER_IP:9100` for unattended ESC/POS thermal printers (58mm/80mm).

---

## Production Deployment Checklist

- [ ] Switch `prisma/schema.prisma` to `postgresql` and run `npx prisma migrate deploy`
- [ ] Generate a strong 64-byte `SESSION_SECRET`
- [ ] Set `NEXT_PUBLIC_DEMO_MODE="false"` and `ALLOW_DEMO_LOGIN="false"`
- [ ] Delete/rotate seeded `@captioncook.demo` accounts and create real staff passwords
- [ ] Edit business phone, exact Warangal street address, operating hours, WhatsApp number, and policy copy in `/admin` → Settings
- [ ] Verify HTTPS, CSP/security headers, database backups, and payment/delivery webhook signatures before enabling live modes
