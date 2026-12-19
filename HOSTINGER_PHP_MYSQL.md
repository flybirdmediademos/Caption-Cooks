# Caption Cook — React.js + PHP 8 + MySQL (Hostinger `public_html` Ready)

This **`dev`** branch is built specifically for **Hostinger PHP/HTML (`public_html`) hosting** with zero Node.js server required:

- **Frontend:** Pure **React.js (Vite + Tailwind CSS v4)** pre-built into `index.html`, `assets/`, `images/`, `manifest.json` (source in `frontend/` + `src/`).
- **Backend:** Pure **PHP 8 + PDO MySQL REST API** (`api/index.php`, `api/admin_routes.php`, `api/helpers.php`, `api/db.php`).
- **Database:** **MySQL** (`database/schema.sql` + `database/seed.sql` — 30 tables, **1,426 rows**, including 13 categories, 47 dishes, 30 customers, 130 orders, coupons, Warangal zones, 3 simulated delivery partners, and WhatsApp **`919391215674`**).
- **Apache Routing:** `.htaccess` routes `/api/*` → `api/index.php` and SPA routes (`/menu`, `/admin`, `/kitchen`, `/delivery`, `/track/*`) → `index.html`.

*(The `main` branch keeps the Next.js 16 backup unchanged.)*

---

## Hostinger Deployment Steps (`public_html`)

### 1. Create MySQL Database in hPanel
- **Databases → Management → Create a New MySQL Database**
- Save your **Database Name**, **Username**, and **Password**.

### 2. Import Schema & Seed Data (phpMyAdmin)
- Open **phpMyAdmin** for your new database.
- Import **`database/schema.sql`** first (creates 30 tables).
- Import **`database/seed.sql`** second (loads 1,426 demo rows + bcrypt-hashed accounts).

### 3. Configure `api/.env.php` (File Manager)
In Hostinger **File Manager → `public_html/api/`**, copy `.env.example.php` → **`.env.php`** and update your MySQL credentials:
```php
<?php
return [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'YOUR_DB_NAME',
    'DB_USER' => 'YOUR_DB_USER',
    'DB_PASS' => 'YOUR_DB_PASS',
    'SESSION_SECRET' => 'change-this-to-a-long-random-secret',
    'APP_URL' => 'https://captioncook.flybirdmedia.online',
    'DEMO_MODE' => true,
    'ALLOW_DEMO_LOGIN' => true,
];
```
> `.env.php` is blocked by `.htaccess` and ignored by Git, so future Git auto-deploys never overwrite your real password!

### 4. Verify Live Health
Open **`https://captioncook.flybirdmedia.online/api/health`** → should return:
```json
{"ok":true,"stack":"React.js + PHP 8 + MySQL","menuItems":47}
```

### Demo Logins (Disable before real public launch!)
| Portal | URL | Email | Password |
| :--- | :--- | :--- | :--- |
| Super Admin | `/admin/login` | `admin@captioncook.demo` | `Admin@123` |
| Kitchen KDS | `/kitchen/login` | `kitchen@captioncook.demo` | `Kitchen@123` |
| Delivery Hub | `/delivery/login` | `delivery@captioncook.demo` | `Delivery@123` |
| Customer | `/login` | `customer@captioncook.demo` | `Customer@123` |

### Rebuilding Frontend (for future UI edits)
```bash
cd frontend
npm run build
# Copy frontend/dist/{index.html,assets,images,manifest.json} back to root & git push origin dev
```
