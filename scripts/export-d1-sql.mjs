import fs from 'node:fs/promises';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function sqlVal(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (v instanceof Date) return String(v.getTime()); // Prisma SQLite stores DateTime as epoch ms integer
  if (typeof v === 'bigint') return String(v);
  const s = String(v).replace(/'/g, "''");
  return `'${s}'`;
}

// Foreign-key safe insertion order
const MODELS = [
  ['Role', 'role'],
  ['User', 'user'],
  ['CustomerAddress', 'customerAddress'],
  ['Category', 'category'],
  ['MenuItem', 'menuItem'],
  ['FoodVariation', 'foodVariation'],
  ['Addon', 'addon'],
  ['MenuItemAddon', 'menuItemAddon'],
  ['Coupon', 'coupon'],
  ['Banner', 'banner'],
  ['Promotion', 'promotion'],
  ['DeliveryArea', 'deliveryArea'],
  ['DeliveryPartner', 'deliveryPartner'],
  ['Order', 'order'],
  ['OrderItem', 'orderItem'],
  ['OrderStatusHistory', 'orderStatusHistory'],
  ['Payment', 'payment'],
  ['Refund', 'refund'],
  ['DeliveryQuotation', 'deliveryQuotation'],
  ['DeliveryBooking', 'deliveryBooking'],
  ['PrintJob', 'printJob'],
  ['NotificationTemplate', 'notificationTemplate'],
  ['NotificationLog', 'notificationLog'],
  ['Review', 'review'],
  ['Setting', 'setting'],
  ['AuditLog', 'auditLog'],
];

async function main() {
  const out = [
    '-- Caption Cook — Cloudflare D1 Seed Data Dump',
    '-- Generated directly from prisma/dev.db',
    'PRAGMA foreign_keys = OFF;',
    '',
  ];

  let totalRows = 0;
  for (const [table, delegate] of MODELS) {
    const rows = await prisma[delegate].findMany();
    if (!rows.length) continue;
    out.push(`-- ${table} (${rows.length} rows)`);
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((c) => sqlVal(row[c]));
      out.push(
        `INSERT OR IGNORE INTO "${table}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${vals.join(', ')});`
      );
      totalRows++;
    }
    out.push('');
  }
  out.push('PRAGMA foreign_keys = ON;');

  const dest = path.resolve('prisma/d1-seed.sql');
  await fs.writeFile(dest, out.join('\n'), 'utf8');
  console.log(`Exported ${totalRows} rows to ${dest}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
