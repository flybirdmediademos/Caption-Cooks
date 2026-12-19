import fs from 'node:fs/promises';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

// Note: uses node:sqlite (built into Node 24) to read prisma/dev.db directly
// even though prisma/schema.prisma is now set to mysql!
import { DatabaseSync } from 'node:sqlite';

const dbPath = path.resolve('prisma/dev.db');
const db = new DatabaseSync(dbPath, { readOnly: true });

// Generate real PHP bcrypt hashes using XAMPP PHP
const phpHashCode = `<?php echo json_encode([
  'admin' => password_hash('Admin@123', PASSWORD_BCRYPT),
  'kitchen' => password_hash('Kitchen@123', PASSWORD_BCRYPT),
  'delivery' => password_hash('Delivery@123', PASSWORD_BCRYPT),
  'customer' => password_hash('Customer@123', PASSWORD_BCRYPT),
]);`;
const hashRaw = execSync('"C:\\xampp\\php\\php.exe"', { input: phpHashCode, encoding: 'utf8' });
const hashes = JSON.parse(hashRaw.trim());

const DATE_COLS = new Set([
  'createdAt', 'updatedAt', 'lastLoginAt', 'expiresAt', 'revokedAt', 'usedAt',
  'prepStartedAt', 'foodReadyAt', 'deliveredAt', 'cancelledAt', 'validFrom',
  'validUntil', 'startsAt', 'endsAt', 'lastHealthCheck', 'assignedAt',
  'pickedUpAt', 'printedAt',
]);

const BOOL_COLS = new Set([
  'isActive', 'isDemo', 'isDefault', 'isVeg', 'isAvailable', 'isBestseller',
  'isChefSpecial', 'isTrending', 'isFeatured', 'firstOrderOnly', 'isPaused',
  'isEnabled', 'isSimulated', 'isApproved', 'isVerified', 'isSelected',
]);

function toMySqlDateTime(val) {
  if (val === null || val === undefined || val === '') return 'NULL';
  let d;
  if (typeof val === 'number') d = new Date(val);
  else if (/^\d+$/.test(String(val))) d = new Date(Number(val));
  else d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'NULL';
  const iso = d.toISOString().slice(0, 19).replace('T', ' ');
  return `'${iso}'`;
}

function escapeSql(val) {
  return "'" + String(val)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(/\0/g, '') + "'";
}

function formatVal(table, col, val) {
  if (val === null || val === undefined) return 'NULL';
  if (table === 'User' && col === 'passwordHash') {
    return escapeSql(hashes.customer); // replaced per email below
  }
  if (DATE_COLS.has(col)) return toMySqlDateTime(val);
  if (BOOL_COLS.has(col)) return val ? '1' : '0';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  return escapeSql(val);
}

const TABLES = [
  'Role',
  'User',
  'CustomerAddress',
  'Category',
  'MenuItem',
  'FoodVariation',
  'Addon',
  'MenuItemAddon',
  'Coupon',
  'Banner',
  'Promotion',
  'DeliveryArea',
  'DeliveryPartner',
  'Order',
  'OrderItem',
  'OrderStatusHistory',
  'Payment',
  'Refund',
  'DeliveryQuotation',
  'DeliveryBooking',
  'PrintJob',
  'NotificationTemplate',
  'NotificationLog',
  'Review',
  'Setting',
  'AuditLog',
];

async function main() {
  await fs.mkdir('database', { recursive: true });

  // Build schema.sql from prisma/mysql-schema.sql cleanly
  const rawSchema = await fs.readFile('prisma/mysql-schema.sql', 'utf8');
  const cleanSchema = `-- Caption Cook — Hostinger MySQL Schema
-- Import this FIRST in phpMyAdmin, then import database/seed.sql
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

${rawSchema}

SET FOREIGN_KEY_CHECKS = 1;
`;
  await fs.writeFile('database/schema.sql', cleanSchema, 'utf8');

  // Build seed.sql from live SQLite dev.db
  const out = [
    '-- Caption Cook — Hostinger MySQL Seed Data',
    '-- Demo accounts (bcrypt hashed for PHP password_verify):',
    '--   admin@captioncook.demo    / Admin@123',
    '--   kitchen@captioncook.demo  / Kitchen@123',
    '--   delivery@captioncook.demo / Delivery@123',
    '--   customer@captioncook.demo / Customer@123',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ];

  let totalRows = 0;
  for (const table of TABLES) {
    let rows = [];
    try {
      rows = db.prepare(`SELECT * FROM "${table}"`).all();
    } catch {
      continue;
    }
    if (!rows.length) continue;
    out.push(`-- ${table} (${rows.length} rows)`);
    for (const row of rows) {
      const cols = Object.keys(row);
      const vals = cols.map((col) => {
        if (table === 'User' && col === 'passwordHash') {
          if (row.email === 'admin@captioncook.demo') return escapeSql(hashes.admin);
          if (row.email === 'kitchen@captioncook.demo') return escapeSql(hashes.kitchen);
          if (row.email === 'delivery@captioncook.demo') return escapeSql(hashes.delivery);
          return escapeSql(hashes.customer);
        }
        return formatVal(table, col, row[col]);
      });
      out.push(
        `INSERT IGNORE INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (${vals.join(', ')});`
      );
      totalRows++;
    }
    out.push('');
  }
  out.push('SET FOREIGN_KEY_CHECKS = 1;');

  await fs.writeFile('database/seed.sql', out.join('\n'), 'utf8');
  console.log(`SUCCESS: Exported ${totalRows} rows to database/seed.sql and schema to database/schema.sql`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
