<?php
// Caption Cook — PHP 8 PDO REST API Front Controller
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/admin_routes.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$route = preg_replace('#^.*/api/?#', '', $uri);
$route = trim($route, '/');

try {
    $pdo = cc_db();

    // Health check
    if ($route === 'health') {
        $count = (int) $pdo->query('SELECT COUNT(*) FROM `MenuItem`')->fetchColumn();
        cc_json(['ok' => true, 'stack' => 'React.js + PHP 8 + MySQL', 'menuItems' => $count]);
    }

    // AUTH
    if ($route === 'auth/me') {
        if ($method === 'GET') {
            cc_json(['user' => cc_user()]);
        }
        $user = cc_require_auth();
        if ($method === 'PATCH') {
            $b = cc_body();
            if (!empty($b['name'])) $pdo->prepare('UPDATE `User` SET `name` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([trim($b['name']), cc_now(), $user['id']]);
            if (!empty($b['phone'])) $pdo->prepare('UPDATE `User` SET `phone` = ?, `updatedAt` = ? WHERE `id` = ?')->execute([trim($b['phone']), cc_now(), $user['id']]);
            cc_json(['user' => cc_user()]);
        }
        if ($method === 'DELETE') {
            $pdo->prepare('UPDATE `Session` SET `revokedAt` = ? WHERE `userId` = ?')->execute([cc_now(), $user['id']]);
            $pdo->prepare('UPDATE `User` SET `isActive` = 0 WHERE `id` = ?')->execute([$user['id']]);
            cc_clear_session_cookie();
            cc_json(['ok' => true]);
        }
    }

    if ($route === 'auth/login' && $method === 'POST') {
        $b = cc_body();
        $idf = strtolower(trim($b['identifier'] ?? ''));
        $pw = (string) ($b['password'] ?? '');
        if (!$idf || !$pw) cc_json(['error' => 'Enter valid email/phone and password.'], 400);
        $st = $pdo->prepare('SELECT u.*, r.name AS roleName, r.displayName AS roleDisplayName FROM `User` u INNER JOIN `Role` r ON r.id = u.roleId WHERE LOWER(u.email) = ? OR u.phone = ? LIMIT 1');
        $st->execute([$idf, trim($b['identifier'] ?? '')]);
        $u = $st->fetch();
        if (!$u || !(bool) $u['isActive'] || !password_verify($pw, $u['passwordHash'])) {
            cc_json(['error' => 'Invalid credentials.'], 401);
        }
        cc_create_session($u['id']);
        unset($u['passwordHash']);
        $u['isDemo'] = (bool) $u['isDemo'];
        cc_audit($u, 'LOGIN', 'SESSION', null, ['method' => 'password']);
        cc_json(['user' => $u]);
    }

    if ($route === 'auth/demo' && $method === 'POST') {
        if (!CC_ALLOW_DEMO_LOGIN) cc_json(['error' => 'Demo login is disabled in production.'], 403);
        $map = [
            'SUPER_ADMIN' => 'admin@captioncook.demo',
            'KITCHEN_STAFF' => 'kitchen@captioncook.demo',
            'DELIVERY_MANAGER' => 'delivery@captioncook.demo',
            'CUSTOMER' => 'customer@captioncook.demo',
        ];
        $b = cc_body();
        $role = $b['role'] ?? '';
        if (!isset($map[$role])) cc_json(['error' => 'Invalid demo role.'], 400);
        $st = $pdo->prepare('SELECT u.*, r.name AS roleName, r.displayName AS roleDisplayName FROM `User` u INNER JOIN `Role` r ON r.id = u.roleId WHERE u.email = ? LIMIT 1');
        $st->execute([$map[$role]]);
        $u = $st->fetch();
        if (!$u) cc_json(['error' => 'Demo account not seeded. Import database/seed.sql first.'], 404);
        cc_create_session($u['id']);
        unset($u['passwordHash']);
        $u['isDemo'] = (bool) $u['isDemo'];
        cc_audit($u, 'DEMO_LOGIN', 'SESSION', null, ['role' => $role]);
        cc_json(['user' => $u]);
    }

    if ($route === 'auth/register' && $method === 'POST') {
        $b = cc_body();
        $name = trim($b['name'] ?? '');
        $email = strtolower(trim($b['email'] ?? ''));
        $phone = trim($b['phone'] ?? '');
        $pw = (string) ($b['password'] ?? '');
        if (strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($phone) < 10 || strlen($pw) < 6) {
            cc_json(['error' => 'Enter valid name, email, 10-digit phone, and 6+ char password.'], 400);
        }
        $ex = $pdo->prepare('SELECT `id` FROM `User` WHERE LOWER(`email`) = ? OR `phone` = ? LIMIT 1');
        $ex->execute([$email, $phone]);
        if ($ex->fetch()) cc_json(['error' => 'Email or phone already registered.'], 409);
        $roleId = (string) $pdo->query("SELECT `id` FROM `Role` WHERE `name` = 'CUSTOMER' LIMIT 1")->fetchColumn();
        $id = cc_id('usr');
        $now = cc_now();
        $pdo->prepare('INSERT INTO `User` (`id`, `email`, `phone`, `name`, `passwordHash`, `roleId`, `isActive`, `isDemo`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, ?)')
            ->execute([$id, $email, $phone, $name, password_hash($pw, PASSWORD_BCRYPT), $roleId, $now, $now]);
        cc_create_session($id);
        cc_send_notif(null, 'REGISTER', ['customerName' => $name], $phone, 'WHATSAPP');
        cc_json(['user' => ['id' => $id, 'name' => $name, 'email' => $email, 'phone' => $phone, 'roleName' => 'CUSTOMER', 'roleDisplayName' => 'Customer', 'isDemo' => false]], 201);
    }

    if ($route === 'auth/logout' && $method === 'POST') {
        $tok = $_COOKIE[CC_SESSION_COOKIE] ?? '';
        if ($tok) $pdo->prepare('UPDATE `Session` SET `revokedAt` = ? WHERE `token` = ?')->execute([cc_now(), $tok]);
        cc_clear_session_cookie();
        cc_json(['ok' => true]);
    }

    if ($route === 'auth/otp' && $method === 'POST') {
        $b = cc_body();
        $action = $b['action'] ?? '';
        $target = strtolower(trim($b['target'] ?? ''));
        if ($action === 'SEND') {
            $otp = (string) random_int(100000, 999999);
            $us = $pdo->prepare('SELECT `id` FROM `User` WHERE LOWER(`email`) = ? OR `phone` = ? LIMIT 1');
            $us->execute([$target, trim($b['target'] ?? '')]);
            $uid = $us->fetchColumn() ?: null;
            $pdo->prepare('INSERT INTO `OtpCode` (`id`, `userId`, `target`, `codeHash`, `purpose`, `expiresAt`, `attempts`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
                ->execute([cc_id('otp'), $uid, $target, hash_hmac('sha256', $otp, CC_SESSION_SECRET), 'LOGIN', gmdate('Y-m-d H:i:s', time() + 300), cc_now()]);
            cc_send_notif(null, 'OTP_LOGIN', ['otp' => $otp], $target, 'SMS');
            cc_json(['sent' => true, 'isSimulated' => true, 'message' => CC_DEMO_MODE ? "Simulated OTP logged. Demo OTP: {$otp}" : 'OTP sent.', 'demoOtp' => CC_DEMO_MODE ? $otp : null]);
        }
        if ($action === 'VERIFY') {
            $code = trim($b['code'] ?? '');
            $st = $pdo->prepare("SELECT * FROM `OtpCode` WHERE `target` = ? AND `usedAt` IS NULL AND `expiresAt` > ? ORDER BY `createdAt` DESC LIMIT 1");
            $st->execute([$target, cc_now()]);
            $rec = $st->fetch();
            if (!$rec || !hash_equals($rec['codeHash'], hash_hmac('sha256', $code, CC_SESSION_SECRET))) {
                cc_json(['error' => 'Invalid or expired OTP.'], 400);
            }
            $pdo->prepare('UPDATE `OtpCode` SET `usedAt` = ? WHERE `id` = ?')->execute([cc_now(), $rec['id']]);
            if (!$rec['userId']) cc_json(['error' => 'No account linked. Please register.'], 404);
            $us = $pdo->prepare('SELECT u.*, r.name AS roleName, r.displayName AS roleDisplayName FROM `User` u INNER JOIN `Role` r ON r.id = u.roleId WHERE u.id = ? LIMIT 1');
            $us->execute([$rec['userId']]);
            $u = $us->fetch();
            cc_create_session($u['id']);
            unset($u['passwordHash']);
            cc_json(['user' => $u]);
        }
    }

    // CATALOG
    if ($route === 'catalog' && $method === 'GET') {
        $cats = $pdo->query('SELECT c.*, (SELECT COUNT(*) FROM `MenuItem` m WHERE m.categoryId = c.id) AS itemCount FROM `Category` c WHERE c.isActive = 1 ORDER BY c.sortOrder ASC')->fetchAll();
        foreach ($cats as &$c) $c['_count'] = ['items' => (int) $c['itemCount']];

        $where = ['1=1'];
        $params = [];
        if (!empty($_GET['category']) && $_GET['category'] !== 'all') {
            $where[] = 'c.slug = ?'; $params[] = $_GET['category'];
        }
        if (!empty($_GET['search'])) {
            $q = '%' . trim($_GET['search']) . '%';
            $where[] = '(m.name LIKE ? OR m.description LIKE ? OR c.name LIKE ?)';
            array_push($params, $q, $q, $q);
        }
        $veg = $_GET['veg'] ?? '';
        if ($veg === 'veg' || $veg === 'true') $where[] = 'm.isVeg = 1';
        if ($veg === 'nonveg' || $veg === 'false') $where[] = 'm.isVeg = 0';
        $badge = $_GET['badge'] ?? '';
        if ($badge === 'bestseller') $where[] = 'm.isBestseller = 1';
        if ($badge === 'chef') $where[] = 'm.isChefSpecial = 1';
        if ($badge === 'trending') $where[] = 'm.isTrending = 1';

        $sort = $_GET['sort'] ?? 'popular';
        $orderBy = 'm.isBestseller DESC, m.rating DESC';
        if ($sort === 'price_asc') $orderBy = 'COALESCE(m.discountedPrice, m.regularPrice) ASC';
        if ($sort === 'price_desc') $orderBy = 'COALESCE(m.discountedPrice, m.regularPrice) DESC';
        if ($sort === 'rating') $orderBy = 'm.rating DESC';
        if ($sort === 'prep') $orderBy = 'm.prepTimeMinutes ASC';

        $st = $pdo->prepare('SELECT m.*, c.name AS categoryName, c.slug AS categorySlug FROM `MenuItem` m INNER JOIN `Category` c ON c.id = m.categoryId WHERE ' . implode(' AND ', $where) . " ORDER BY {$orderBy}");
        $st->execute($params);
        $items = cc_hydrate_menu_items($st->fetchAll());

        $banners = $pdo->query('SELECT * FROM `Banner` WHERE `isActive` = 1 ORDER BY `sortOrder` ASC')->fetchAll();
        $promotions = $pdo->query('SELECT * FROM `Promotion` WHERE `isActive` = 1 ORDER BY `createdAt` DESC')->fetchAll();
        $coupons = $pdo->query('SELECT * FROM `Coupon` WHERE `isActive` = 1 ORDER BY `createdAt` DESC')->fetchAll();
        foreach ($coupons as &$cp) { $cp['minOrderValue'] = (float) $cp['minOrderValue']; $cp['discountValue'] = (float) $cp['discountValue']; $cp['firstOrderOnly'] = (bool) $cp['firstOrderOnly']; }
        $reviews = $pdo->query('SELECT * FROM `Review` WHERE `isApproved` = 1 ORDER BY `createdAt` DESC LIMIT 12')->fetchAll();
        foreach ($reviews as &$rv) { $rv['rating'] = (int) $rv['rating']; $rv['isDemo'] = (bool) $rv['isDemo']; }
        $areas = $pdo->query('SELECT * FROM `DeliveryArea` WHERE `isActive` = 1 ORDER BY `name` ASC')->fetchAll();
        foreach ($areas as &$ar) { $ar['isPaused'] = (bool) $ar['isPaused']; $ar['estimatedMins'] = (int) $ar['estimatedMins']; $ar['minOrderValue'] = (float) $ar['minOrderValue']; }

        cc_json([
            'categories' => $cats,
            'items' => $items,
            'banners' => $banners,
            'promotions' => $promotions,
            'coupons' => $coupons,
            'reviews' => $reviews,
            'deliveryAreas' => $areas,
            'settings' => cc_settings(),
        ]);
    }

    // SINGLE MENU ITEM
    if (preg_match('#^menu/([^/]+)$#', $route, $m) && $method === 'GET') {
        $st = $pdo->prepare('SELECT m.*, c.name AS categoryName, c.slug AS categorySlug FROM `MenuItem` m INNER JOIN `Category` c ON c.id = m.categoryId WHERE m.slug = ? OR m.id = ? LIMIT 1');
        $st->execute([$m[1], $m[1]]);
        $row = $st->fetch();
        if (!$row) cc_json(['error' => 'Food item not found'], 404);
        $item = cc_hydrate_menu_items([$row])[0];
        $recSt = $pdo->prepare('SELECT m.*, c.name AS categoryName, c.slug AS categorySlug FROM `MenuItem` m INNER JOIN `Category` c ON c.id = m.categoryId WHERE m.id != ? AND m.isAvailable = 1 ORDER BY (m.categoryId = ?) DESC, m.isBestseller DESC LIMIT 4');
        $recSt->execute([$item['id'], $item['categoryId']]);
        cc_json(['item' => $item, 'recommended' => cc_hydrate_menu_items($recSt->fetchAll())]);
    }

    // DELIVERY CHECK
    if ($route === 'delivery/check') {
        $b = $method === 'POST' ? cc_body() : $_GET;
        cc_json(cc_check_delivery($b['pincode'] ?? null, $b['area'] ?? null, (float) ($b['subtotal'] ?? 0)));
    }

    // CART CALCULATE (Authoritative server-side pricing!)
    if ($route === 'cart/calculate' && $method === 'POST') {
        $u = cc_user();
        $b = cc_body();
        cc_json(cc_calc_pricing($b['items'] ?? [], $b['orderType'] ?? 'DELIVERY', $b['couponCode'] ?? null, $u['id'] ?? null, $b['pincode'] ?? null, $b['area'] ?? null));
    }

    // ADDRESSES
    if ($route === 'addresses') {
        $u = cc_require_auth();
        if ($method === 'GET') {
            $st = $pdo->prepare('SELECT * FROM `CustomerAddress` WHERE `userId` = ? ORDER BY `isDefault` DESC, `updatedAt` DESC');
            $st->execute([$u['id']]);
            $rows = $st->fetchAll();
            foreach ($rows as &$r) $r['isDefault'] = (bool) $r['isDefault'];
            cc_json(['addresses' => $rows]);
        }
        if ($method === 'POST') {
            $b = cc_body();
            if (!preg_match('/^\d{6}$/', (string) ($b['pincode'] ?? ''))) cc_json(['error' => 'Enter a valid 6-digit pincode'], 400);
            if (!empty($b['isDefault'])) $pdo->prepare('UPDATE `CustomerAddress` SET `isDefault` = 0 WHERE `userId` = ?')->execute([$u['id']]);
            $id = cc_id('adr');
            $now = cc_now();
            $pdo->prepare('INSERT INTO `CustomerAddress` (`id`, `userId`, `label`, `recipient`, `phone`, `doorNo`, `street`, `area`, `landmark`, `city`, `state`, `pincode`, `isDefault`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, "Warangal", "Telangana", ?, ?, ?, ?)')
                ->execute([$id, $u['id'], $b['label'] ?? 'Home', $b['recipient'] ?? $u['name'], $b['phone'] ?? '', $b['doorNo'] ?? '', $b['street'] ?? '', $b['area'] ?? 'Hanamkonda', $b['landmark'] ?? null, $b['pincode'], cc_bool($b['isDefault'] ?? false) ? 1 : 0, $now, $now]);
            $st = $pdo->prepare('SELECT * FROM `CustomerAddress` WHERE `id` = ?');
            $st->execute([$id]);
            cc_json(['address' => $st->fetch()], 201);
        }
        if ($method === 'DELETE' && !empty($_GET['id'])) {
            $pdo->prepare('DELETE FROM `CustomerAddress` WHERE `id` = ? AND `userId` = ?')->execute([$_GET['id'], $u['id']]);
            cc_json(['ok' => true]);
        }
    }

    // FAVOURITES
    if ($route === 'favourites') {
        $u = cc_require_auth();
        if ($method === 'GET') {
            $st = $pdo->prepare('SELECT m.*, c.name AS categoryName, c.slug AS categorySlug FROM `Favourite` f INNER JOIN `MenuItem` m ON m.id = f.menuItemId INNER JOIN `Category` c ON c.id = m.categoryId WHERE f.userId = ? ORDER BY f.createdAt DESC');
            $st->execute([$u['id']]);
            cc_json(['favourites' => cc_hydrate_menu_items($st->fetchAll())]);
        }
        if ($method === 'POST') {
            $b = cc_body();
            $mid = $b['menuItemId'] ?? '';
            $ex = $pdo->prepare('SELECT `id` FROM `Favourite` WHERE `userId` = ? AND `menuItemId` = ? LIMIT 1');
            $ex->execute([$u['id'], $mid]);
            $found = $ex->fetchColumn();
            if ($found) {
                $pdo->prepare('DELETE FROM `Favourite` WHERE `id` = ?')->execute([$found]);
                cc_json(['favourited' => false]);
            }
            $pdo->prepare('INSERT INTO `Favourite` (`id`, `userId`, `menuItemId`, `createdAt`) VALUES (?, ?, ?, ?)')->execute([cc_id('fav'), $u['id'], $mid, cc_now()]);
            cc_json(['favourited' => true]);
        }
    }

    // ORDERS LIST & CREATE
    if ($route === 'orders') {
        $u = cc_require_auth();
        if ($method === 'GET') {
            $where = ['1=1'];
            $params = [];
            if ($u['roleName'] === 'CUSTOMER') { $where[] = 'o.userId = ?'; $params[] = $u['id']; }
            $status = $_GET['status'] ?? '';
            if ($status === 'LIVE') $where[] = "o.status NOT IN ('DELIVERED','CANCELLED','REFUNDED')";
            elseif ($status && $status !== 'ALL') { $where[] = 'o.status = ?'; $params[] = $status; }
            $st = $pdo->prepare('SELECT o.*, u.name AS userName, u.email AS userEmail, u.phone AS userPhone FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE ' . implode(' AND ', $where) . ' ORDER BY o.createdAt DESC LIMIT 100');
            $st->execute($params);
            cc_json(['orders' => cc_hydrate_orders($st->fetchAll(), true)]);
        }
        if ($method === 'POST') {
            $b = cc_body();
            if (!empty($b['idempotencyKey'])) {
                $ex = $pdo->prepare('SELECT o.*, u.name AS userName FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.idempotencyKey = ? LIMIT 1');
                $ex->execute([$b['idempotencyKey']]);
                $found = $ex->fetch();
                if ($found) cc_json(['order' => cc_hydrate_orders([$found], true)[0], 'duplicatePrevented' => true]);
            }
            $orderType = $b['orderType'] ?? 'DELIVERY';
            $addrSnap = ['label' => 'Pickup', 'recipient' => $u['name'], 'doorNo' => 'Store Counter', 'area' => 'Warangal', 'pincode' => '506002'];
            $addrId = null; $pin = null; $area = null;
            if ($orderType === 'DELIVERY') {
                if (!empty($b['addressId'])) {
                    $as = $pdo->prepare('SELECT * FROM `CustomerAddress` WHERE `id` = ? AND `userId` = ? LIMIT 1');
                    $as->execute([$b['addressId'], $u['id']]);
                    $ad = $as->fetch();
                    if (!$ad) cc_json(['error' => 'Selected address not found.'], 404);
                    $addrSnap = $ad; $addrId = $ad['id']; $pin = $ad['pincode']; $area = $ad['area'];
                } elseif (!empty($b['addressInline'])) {
                    $addrSnap = $b['addressInline']; $pin = $addrSnap['pincode'] ?? null; $area = $addrSnap['area'] ?? null;
                } else {
                    cc_json(['error' => 'Please select or enter a delivery address.'], 400);
                }
            }
            $pricing = cc_calc_pricing($b['items'] ?? [], $orderType, $b['couponCode'] ?? null, $u['id'], $pin, $area);
            if ($pricing['errors']) cc_json(['error' => $pricing['errors'][0]], 400);
            if (!empty($b['couponCode']) && $pricing['couponError']) cc_json(['error' => $pricing['couponError']], 400);

            $payMethod = $b['paymentMethod'] ?? 'COD';
            if ($payMethod === 'ONLINE' && cc_bool($b['simulatePaymentFailure'] ?? false)) {
                cc_json(['error' => 'Simulated online payment failed. No order was charged.'], 402);
            }
            $payStatus = $payMethod === 'ONLINE' ? 'PAID' : 'PENDING';
            $payRecStatus = $payMethod === 'ONLINE' ? 'CAPTURED' : 'PENDING';

            $cnt = (int) $pdo->query('SELECT COUNT(*) FROM `Order`')->fetchColumn();
            $orderNo = 'CC-2026-' . str_pad((string) (1001 + $cnt), 4, '0', STR_PAD_LEFT);
            $oid = cc_id('ord');
            $now = cc_now();

            $pdo->beginTransaction();
            $pdo->prepare('INSERT INTO `Order` (`id`, `orderNumber`, `idempotencyKey`, `userId`, `addressId`, `deliveryAddressSnap`, `orderType`, `status`, `priority`, `paymentMethod`, `paymentStatus`, `subtotal`, `discountAmount`, `couponId`, `couponCode`, `deliveryFee`, `packagingFee`, `taxAmount`, `grandTotal`, `estimatedPrepMins`, `estimatedDeliveryMins`, `customerNote`, `deliveryAreaName`, `deliveryPincode`, `isDemo`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, ?, "ORDER_PLACED", "NORMAL", ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)')
                ->execute([$oid, $orderNo, $b['idempotencyKey'] ?? null, $u['id'], $addrId, json_encode($addrSnap), $orderType, $payMethod, $payStatus, $pricing['subtotal'], $pricing['discountAmount'], $pricing['coupon']['id'] ?? null, $pricing['coupon']['code'] ?? null, $pricing['deliveryFee'], $pricing['packagingFee'], $pricing['taxAmount'], $pricing['grandTotal'], $pricing['estimatedPrepMins'], $pricing['estimatedDeliveryMins'], $b['customerNote'] ?? null, $pricing['deliveryCheck']['areaName'] ?? ($orderType === 'PICKUP' ? 'Store Pickup' : $area), $pin, $now, $now]);

            foreach ($pricing['items'] as $l) {
                $pdo->prepare('INSERT INTO `OrderItem` (`id`, `orderId`, `menuItemId`, `itemName`, `isVeg`, `variationName`, `unitPrice`, `quantity`, `addonsJson`, `addonsTotal`, `spiceLevel`, `instructions`, `lineTotal`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
                    ->execute([cc_id('oit'), $oid, $l['menuItemId'], $l['itemName'], $l['isVeg'] ? 1 : 0, $l['variationName'], $l['unitPrice'], $l['quantity'], json_encode($l['addons']), $l['addonsTotal'], $l['spiceLevel'], $l['instructions'], $l['lineTotal']]);
            }
            $pdo->prepare('INSERT INTO `OrderStatusHistory` (`id`, `orderId`, `status`, `note`, `actorName`, `actorRole`, `createdAt`) VALUES (?, ?, "ORDER_PLACED", ?, ?, ?, ?)')
                ->execute([cc_id('osh'), $oid, $payMethod === 'ONLINE' ? 'Order placed (Online Test Paid)' : 'Order placed (COD)', $u['name'], $u['roleName'], $now]);
            $pdo->prepare('INSERT INTO `Payment` (`id`, `orderId`, `provider`, `method`, `status`, `amount`, `currency`, `createdAt`, `updatedAt`) VALUES (?, ?, ?, ?, ?, ?, "INR", ?, ?)')
                ->execute([cc_id('pay'), $oid, $payMethod === 'ONLINE' ? 'DEMO' : 'COD', $b['paymentSubMethod'] ?? $payMethod, $payRecStatus, $pricing['grandTotal'], $now, $now]);
            if ($pricing['coupon']) {
                $pdo->prepare('UPDATE `Coupon` SET `usedCount` = `usedCount` + 1 WHERE `id` = ?')->execute([$pricing['coupon']['id']]);
                $pdo->prepare('INSERT INTO `CouponUsage` (`id`, `couponId`, `userId`, `orderId`, `discount`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?)')
                    ->execute([cc_id('cpu'), $pricing['coupon']['id'], $u['id'], $oid, $pricing['coupon']['discountAmount'], $now]);
            }
            $pdo->commit();
            cc_send_notif($oid, 'ORDER_CONFIRMED');
            cc_json(['order' => ['id' => $oid, 'orderNumber' => $orderNo, 'status' => 'ORDER_PLACED', 'grandTotal' => $pricing['grandTotal']]], 201);
        }
    }

    // ORDER INVOICE
    if (preg_match('#^orders/([^/]+)/invoice$#', $route, $m) && $method === 'GET') {
        $u = cc_require_auth();
        $st = $pdo->prepare('SELECT o.*, u.name AS uName, u.email AS uEmail, u.phone AS uPhone FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.id = ? OR o.orderNumber = ? LIMIT 1');
        $st->execute([$m[1], $m[1]]);
        $o = $st->fetch();
        if (!$o) cc_json(['error' => 'Order not found'], 404);
        if ($u['roleName'] === 'CUSTOMER' && $o['userId'] !== $u['id']) cc_json(['error' => 'Forbidden'], 403);
        $its = $pdo->prepare('SELECT * FROM `OrderItem` WHERE `orderId` = ?');
        $its->execute([$o['id']]);
        $items = $its->fetchAll();
        $s = cc_settings();
        header('Content-Type: text/html; charset=utf-8');
        echo "<!doctype html><html><head><meta charset='utf-8'><title>Invoice {$o['orderNumber']}</title><style>body{font-family:Arial,sans-serif;max-width:680px;margin:32px auto;padding:24px;border:1px solid #ddd}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{padding:8px;border-bottom:1px solid #eee;text-align:left}.r{text-align:right}@media print{button{display:none}}</style></head><body>";
        echo "<button onclick='window.print()' style='float:right;padding:8px 14px;background:#e06120;color:#fff;border:0;border-radius:6px'>Print / PDF</button>";
        echo "<h1>{$s['brandName']}</h1><p>{$s['tagline']} • {$s['city']}, {$s['state']}</p><hr/>";
        echo "<p><strong>Invoice:</strong> {$o['orderNumber']} | <strong>Guest:</strong> {$o['uName']} | <strong>Payment:</strong> {$o['paymentMethod']} ({$o['paymentStatus']})</p>";
        echo "<table><tr><th>Item</th><th>Qty</th><th class='r'>Amount</th></tr>";
        foreach ($items as $it) echo "<tr><td>{$it['itemName']}</td><td>{$it['quantity']}</td><td class='r'>₹{$it['lineTotal']}</td></tr>";
        echo "</table><p class='r'><strong>Grand Total: ₹{$o['grandTotal']}</strong></p><small>Demo invoice generated by Caption Cook PHP/MySQL.</small></body></html>";
        exit;
    }

    // SINGLE ORDER GET / PATCH
    if (preg_match('#^orders/([^/]+)$#', $route, $m)) {
        $id = $m[1];
        $st = $pdo->prepare('SELECT o.*, u.name AS userName, u.email AS userEmail, u.phone AS userPhone FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.id = ? OR o.orderNumber = ? LIMIT 1');
        $st->execute([$id, $id]);
        $row = $st->fetch();
        if (!$row) cc_json(['error' => 'Order not found'], 404);
        if ($method === 'GET') {
            $order = cc_hydrate_orders([$row], true)[0];
            cc_json(['order' => $order]);
        }
        if ($method === 'PATCH') {
            $u = cc_require_auth();
            $b = cc_body();
            $next = $b['status'] ?? '';
            if (!$next) cc_json(['error' => 'status required'], 400);
            if ($u['roleName'] === 'CUSTOMER' && ($row['userId'] !== $u['id'] || $next !== 'CANCELLED')) cc_json(['error' => 'Forbidden'], 403);
            if ($u['roleName'] === 'KITCHEN_STAFF' && !in_array($next, ['PREPARING_FOOD', 'FOOD_READY'], true)) cc_json(['error' => 'Forbidden'], 403);
            $now = cc_now();
            $extra = '';
            if ($next === 'PREPARING_FOOD') $extra = ", `prepStartedAt` = '{$now}'";
            if ($next === 'FOOD_READY') $extra = ", `foodReadyAt` = '{$now}'";
            if ($next === 'DELIVERED') $extra = ", `deliveredAt` = '{$now}', `paymentStatus` = IF(`paymentMethod`='COD','PAID',`paymentStatus`)";
            $pdo->prepare("UPDATE `Order` SET `status` = ?, `updatedAt` = ? {$extra} WHERE `id` = ?")->execute([$next, $now, $row['id']]);
            $pdo->prepare('INSERT INTO `OrderStatusHistory` (`id`, `orderId`, `status`, `note`, `actorName`, `actorRole`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([cc_id('osh'), $row['id'], $next, $b['note'] ?? ('Updated to ' . str_replace('_', ' ', $next)), $u['name'], $u['roleName'], $now]);
            $settings = cc_settings();
            if ($next === 'ORDER_CONFIRMED' && $settings['autoPrintKot']) {
                try { cc_create_kot($row['id'], false, 'AUTO (' . $u['name'] . ')'); } catch (Throwable $e) {}
            }
            $nMap = ['ORDER_CONFIRMED' => 'ORDER_ACCEPTED', 'PREPARING_FOOD' => 'PREPARING', 'FOOD_READY' => 'FOOD_READY', 'OUT_FOR_DELIVERY' => 'OUT_FOR_DELIVERY', 'DELIVERED' => 'DELIVERED', 'CANCELLED' => 'CANCELLED'];
            if (isset($nMap[$next])) cc_send_notif($row['id'], $nMap[$next]);
            cc_audit($u, 'ORDER_' . $next, 'ORDER', $row['id'], ['orderNumber' => $row['orderNumber']]);
            $freshSt = $pdo->prepare('SELECT o.*, u.name AS userName, u.email AS userEmail, u.phone AS userPhone FROM `Order` o INNER JOIN `User` u ON u.id = o.userId WHERE o.id = ? LIMIT 1');
            $freshSt->execute([$row['id']]);
            cc_json(['order' => cc_hydrate_orders([$freshSt->fetch()], true)[0]]);
        }
    }

    // Admin / Kitchen / Delivery routes
    if (cc_handle_admin($route, $method)) exit;

    cc_json(['error' => 'API endpoint not found: ' . $route], 404);
} catch (Throwable $e) {
    cc_json(['error' => CC_DEMO_MODE ? $e->getMessage() : 'Internal server error'], 500);
}
