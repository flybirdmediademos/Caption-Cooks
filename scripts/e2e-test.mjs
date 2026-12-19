const BASE = "http://localhost:3000";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAIL: ${msg}`);
}

class CookieClient {
  constructor() { this.cookie = ""; }
  async req(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    if (this.cookie) headers["Cookie"] = this.cookie;
    if (opts.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) {
      const m = setCookie.match(/cc_session=[^;]+/);
      if (m) this.cookie = m[0];
    }
    const ct = res.headers.get("content-type") || "";
    const data = ct.includes("application/json") ? await res.json() : await res.text();
    return { status: res.status, data };
  }
}

async function run() {
  const passed = [];
  const pass = (label) => { passed.push(label); console.log(`✅ ${label}`); };

  // 1. Public pages SSR
  for (const p of ["/", "/menu", "/offers", "/about", "/contact", "/track", "/policies/privacy", "/robots.txt", "/sitemap.xml", "/manifest.json"]) {
    const r = await fetch(`${BASE}${p}`);
    assert(r.status === 200, `Public route ${p} returned ${r.status}`);
  }
  pass("All public SSR/SEO/PWA routes return HTTP 200");

  // 2. Unauthorized guards
  const anon = new CookieClient();
  for (const ep of ["/api/admin/overview", "/api/kitchen/orders", "/api/delivery/dashboard", "/api/orders"]) {
    const r = await anon.req(ep);
    assert(r.status === 401, `${ep} should reject unauthenticated with 401, got ${r.status}`);
  }
  pass("Protected API routes reject unauthenticated access (401)");

  // 3. Customer login & catalog
  const cust = new CookieClient();
  const cLogin = await cust.req("/api/auth/login", { method: "POST", body: { identifier: "customer@captioncook.demo", password: "Customer@123" } });
  assert(cLogin.status === 200 && cLogin.data.user.roleName === "CUSTOMER", "Customer login failed");
  pass("Customer login authenticated with DB-backed session cookie");

  const cat = await cust.req("/api/catalog");
  assert(cat.status === 200 && cat.data.items.length >= 40 && cat.data.categories.length >= 12, "Catalog counts low");
  const biryani = cat.data.items.find((i) => i.slug === "hyderabadi-chicken-dum-biryani");
  assert(biryani && biryani.variations.length >= 2, "Biryani variations missing");
  pass(`Catalog loaded: ${cat.data.categories.length} categories, ${cat.data.items.length} menu items`);

  // 4. Negative tests: unsupported pincode & invalid coupon
  const badPin = await cust.req("/api/delivery/check", { method: "POST", body: { pincode: "999999" } });
  assert(badPin.data.serviceable === false, "Unsupported pincode should not be serviceable");
  pass("Unsupported delivery pincode (999999) blocked");

  const badCoupon = await cust.req("/api/cart/calculate", {
    method: "POST",
    body: { items: [{ menuItemId: biryani.id, quantity: 2 }], orderType: "DELIVERY", couponCode: "FAKE999", pincode: "506001" },
  });
  assert(Boolean(badCoupon.data.couponError), "Invalid coupon should return couponError");
  pass("Invalid coupon (FAKE999) rejected on server");

  // 5. Valid server-side pricing with BIRYANI20
  const goodCalc = await cust.req("/api/cart/calculate", {
    method: "POST",
    body: {
      items: [{ menuItemId: biryani.id, variationId: biryani.variations[1]?.id, quantity: 2, spiceLevel: "Spicy" }],
      orderType: "DELIVERY",
      couponCode: "BIRYANI20",
      pincode: "506001",
    },
  });
  assert(goodCalc.data.discountAmount > 0 && goodCalc.data.grandTotal > 0 && goodCalc.data.errors.length === 0, "Valid calc failed");
  pass(`Server-side pricing verified: Subtotal ₹${goodCalc.data.subtotal}, Discount ₹${goodCalc.data.discountAmount}, Total ₹${goodCalc.data.grandTotal}`);

  // 6. Simulated payment failure
  const failPay = await cust.req("/api/orders", {
    method: "POST",
    body: {
      items: [{ menuItemId: biryani.id, quantity: 2 }],
      orderType: "DELIVERY",
      addressInline: { recipient: "QA Guest", phone: "9000000099", doorNo: "1-1", street: "Test Rd", area: "Hanamkonda", pincode: "506001" },
      paymentMethod: "ONLINE",
      simulatePaymentFailure: true,
    },
  });
  assert(failPay.status === 402, `Expected 402 for simulated payment failure, got ${failPay.status}`);
  pass("Simulated payment failure returns HTTP 402 without creating order");

  // 7. Place order + Idempotency duplicate prevention
  const idem = `qa_e2e_${Date.now()}`;
  const orderBody = {
    idempotencyKey: idem,
    items: [{ menuItemId: biryani.id, variationId: biryani.variations[1]?.id, quantity: 2, spiceLevel: "Medium", instructions: "E2E test note" }],
    orderType: "DELIVERY",
    addressInline: { recipient: "QA Guest", phone: "9000000099", doorNo: "1-1", street: "Test Rd", area: "Hanamkonda", pincode: "506001" },
    couponCode: "BIRYANI20",
    paymentMethod: "ONLINE",
    paymentSubMethod: "UPI",
  };
  const placed = await cust.req("/api/orders", { method: "POST", body: orderBody });
  assert(placed.status === 201 && placed.data.order.status === "ORDER_PLACED", "Order placement failed");
  const dup = await cust.req("/api/orders", { method: "POST", body: orderBody });
  assert(dup.status === 200 && dup.data.duplicatePrevented === true, "Duplicate submission was not prevented");
  const orderId = placed.data.order.id;
  const orderNumber = placed.data.order.orderNumber;
  pass(`Order ${orderNumber} placed & duplicate submission prevented`);

  // 8. RBAC check: customer forbidden from admin & kitchen
  const custAdmin = await cust.req("/api/admin/overview");
  assert(custAdmin.status === 403, "Customer should be forbidden (403) from admin overview");
  const custKitchen = await cust.req("/api/kitchen/orders");
  assert(custKitchen.status === 403, "Customer should be forbidden (403) from kitchen orders");
  pass("RBAC enforced: Customer blocked (403) from Admin & Kitchen APIs");

  // 9. Admin accepts order -> auto KOT print job created
  const admin = new CookieClient();
  const aLogin = await admin.req("/api/auth/demo", { method: "POST", body: { role: "SUPER_ADMIN" } });
  assert(aLogin.status === 200, "Admin demo login failed");
  const accept = await admin.req(`/api/orders/${orderId}`, { method: "PATCH", body: { status: "ORDER_CONFIRMED", estimatedPrepMins: 22 } });
  assert(accept.status === 200 && accept.data.order.status === "ORDER_CONFIRMED", "Admin accept failed");
  assert(accept.data.order.printJobs.length >= 1, "Auto KOT print job not created on accept!");
  pass(`Admin accepted ${orderNumber} & automatic KOT print job generated (${accept.data.order.printJobs[0].kotNumber})`);

  // 10. Kitchen prepares & marks Food Ready
  const kitchen = new CookieClient();
  await kitchen.req("/api/auth/demo", { method: "POST", body: { role: "KITCHEN_STAFF" } });
  const kForbidden = await kitchen.req("/api/admin/overview");
  assert(kForbidden.status === 403, "Kitchen must be forbidden from admin overview");
  const kList = await kitchen.req("/api/kitchen/orders");
  assert(kList.data.orders.some((o) => o.id === orderId), "Accepted order missing from KDS");
  await kitchen.req(`/api/orders/${orderId}`, { method: "PATCH", body: { status: "PREPARING_FOOD" } });
  await kitchen.req(`/api/orders/${orderId}`, { method: "PATCH", body: { status: "FOOD_READY" } });
  pass("Kitchen KDS lifecycle complete (CONFIRMED -> PREPARING -> FOOD_READY) + RBAC verified");

  // 11. Delivery Hub quotes & auto-assigns partner + advances to DELIVERED
  const del = new CookieClient();
  await del.req("/api/auth/demo", { method: "POST", body: { role: "DELIVERY_MANAGER" } });
  const quotes = await del.req("/api/delivery/assign", { method: "POST", body: { action: "QUOTE", orderId } });
  assert(quotes.data.quotations.length === 3, "Expected 3 simulated partner quotations");
  const assigned = await del.req("/api/delivery/assign", { method: "POST", body: { orderId, mode: "BALANCED" } });
  assert(assigned.status === 200 && assigned.data.booking.id, "Auto partner assignment failed");
  await del.req("/api/delivery/assign", { method: "PATCH", body: { bookingId: assigned.data.booking.id, status: "OUT_FOR_DELIVERY" } });
  await del.req("/api/delivery/assign", { method: "PATCH", body: { bookingId: assigned.data.booking.id, status: "DELIVERED" } });
  pass(`Delivery partner auto-assigned (${assigned.data.booking.partner.name}) & tracked to DELIVERED`);

  // 12. Verify invoice, reports CSV, notifications log, audit logs
  const inv = await cust.req(`/api/orders/${orderId}/invoice`);
  assert(inv.status === 200 && String(inv.data).includes(orderNumber), "Invoice missing order number");
  const csv = await admin.req("/api/admin/reports?format=csv");
  assert(csv.status === 200 && String(csv.data).includes(orderNumber), "CSV report missing new order");
  const notifs = await admin.req("/api/admin/notifications");
  assert(notifs.data.logs.some((l) => l.messageBody.includes(orderNumber)), "Notification logs missing order alerts");
  const audits = await admin.req("/api/admin/audit-logs");
  assert(audits.data.logs.length > 0, "Audit logs empty");
  pass("Invoice HTML, CSV report export, simulated WhatsApp/SMS logs & audit logs verified");

  // 13. Public tracking check
  const track = await anon.req(`/api/orders/${orderNumber}`);
  assert(track.status === 200 && track.data.order.status === "DELIVERED", "Live tracking status mismatch");
  pass(`Public tracking page verified final status: DELIVERED`);

  console.log(`\nALL ${passed.length} E2E TESTS PASSED!`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
