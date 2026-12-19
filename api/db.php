<?php
require_once __DIR__ . '/config.php';

function cc_db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', CC_DB_HOST, CC_DB_PORT, CC_DB_NAME);
    $pdo = new PDO($dsn, CC_DB_USER, CC_DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function cc_json($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function cc_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $parsed = json_decode($raw, true);
    return is_array($parsed) ? $parsed : [];
}

function cc_id(string $prefix = 'cc'): string {
    return $prefix . '_' . bin2hex(random_bytes(8));
}

function cc_now(): string {
    return gmdate('Y-m-d H:i:s');
}

function cc_slug(string $s): string {
    $s = strtolower(trim($s));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim($s, '-') ?: 'item';
}

function cc_bool($v): bool {
    return $v === true || $v === 1 || $v === '1' || $v === 'true';
}

function cc_set_session_cookie(string $token, int $expiresTs): void {
    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    setcookie(CC_SESSION_COOKIE, $token, [
        'expires' => $expiresTs,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => $isHttps,
    ]);
}

function cc_clear_session_cookie(): void {
    setcookie(CC_SESSION_COOKIE, '', [
        'expires' => time() - 3600,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function cc_create_session(string $userId): array {
    $pdo = cc_db();
    $token = bin2hex(random_bytes(32));
    $expiresTs = time() + (30 * 86400);
    $expiresAt = gmdate('Y-m-d H:i:s', $expiresTs);
    $stmt = $pdo->prepare('INSERT INTO `Session` (`id`, `token`, `userId`, `userAgent`, `ipAddress`, `expiresAt`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $stmt->execute([
        cc_id('ses'),
        $token,
        $userId,
        substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 250),
        $_SERVER['REMOTE_ADDR'] ?? 'unknown',
        $expiresAt,
        cc_now(),
    ]);
    $pdo->prepare('UPDATE `User` SET `lastLoginAt` = ? WHERE `id` = ?')->execute([cc_now(), $userId]);
    cc_set_session_cookie($token, $expiresTs);
    return ['token' => $token, 'expiresAt' => $expiresAt];
}

function cc_user(): ?array {
    static $cached = false;
    if ($cached !== false) return $cached;
    $token = $_COOKIE[CC_SESSION_COOKIE] ?? '';
    if (!$token) {
        $cached = null;
        return null;
    }
    try {
        $pdo = cc_db();
        $stmt = $pdo->prepare('
            SELECT u.id, u.email, u.phone, u.name, u.isActive, u.isDemo,
                   r.name AS roleName, r.displayName AS roleDisplayName, r.permissions
            FROM `Session` s
            INNER JOIN `User` u ON u.id = s.userId
            INNER JOIN `Role` r ON r.id = u.roleId
            WHERE s.token = ? AND s.revokedAt IS NULL AND s.expiresAt > ? AND u.isActive = 1
            LIMIT 1
        ');
        $stmt->execute([$token, cc_now()]);
        $row = $stmt->fetch();
        if (!$row) {
            $cached = null;
            return null;
        }
        $row['isActive'] = (bool) $row['isActive'];
        $row['isDemo'] = (bool) $row['isDemo'];
        $row['permissions'] = json_decode($row['permissions'] ?? '[]', true) ?: [];
        $cached = $row;
        return $cached;
    } catch (Throwable $e) {
        $cached = null;
        return null;
    }
}

function cc_require_auth(): array {
    $u = cc_user();
    if (!$u) cc_json(['error' => 'Authentication required'], 401);
    return $u;
}

function cc_require_roles(array $roles): array {
    $u = cc_require_auth();
    if (!in_array($u['roleName'], $roles, true)) {
        cc_json(['error' => 'Access denied for your role'], 403);
    }
    return $u;
}

function cc_audit(?array $user, string $action, string $entity, ?string $entityId = null, ?array $details = null): void {
    try {
        cc_db()->prepare('INSERT INTO `AuditLog` (`id`, `userId`, `actorEmail`, `actorRole`, `action`, `entity`, `entityId`, `details`, `ipAddress`, `createdAt`) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([
                cc_id('aud'),
                $user['id'] ?? null,
                $user['email'] ?? 'system',
                $user['roleName'] ?? 'SYSTEM',
                $action,
                $entity,
                $entityId,
                $details ? json_encode($details) : null,
                $_SERVER['REMOTE_ADDR'] ?? null,
                cc_now(),
            ]);
    } catch (Throwable $e) {
        // never break primary action
    }
}

function cc_settings(): array {
    $defaults = [
        'brandName' => 'Caption Cook',
        'tagline' => 'Good Food. Great Mood.',
        'ownerName' => 'Laxman',
        'city' => 'Warangal',
        'state' => 'Telangana',
        'country' => 'India',
        'currency' => 'INR',
        'timezone' => 'Asia/Kolkata',
        'address' => 'Editable in Admin Settings — Warangal, Telangana (Demo Location)',
        'phone' => 'Configure in Admin Settings',
        'whatsapp' => '919391215674',
        'email' => 'contact@captioncook.demo',
        'operatingHours' => 'Configure in Admin Settings (e.g., 11:30 AM – 11:00 PM)',
        'aboutStory' => 'Born from a deep love for authentic Telangana and Hyderabadi flavours, Caption Cook brings slow-cooked dum biryanis, smoky tandoori classics, bold Indo-Chinese plates, and warm family hospitality straight to your table in Warangal.',
        'ownerBio' => 'Founded by Laxman with a single promise — Good Food. Great Mood. Every spice blend is freshly roasted, every handi is sealed for slow dum cooking, and every order is packed with care.',
        'gstPct' => 5,
        'packagingFee' => 20,
        'defaultMinOrderValue' => 199,
        'deliveryPaused' => false,
        'deliveryPauseMessage' => 'Delivery services are temporarily paused.',
        'autoPrintKot' => true,
        'printerPaperWidth' => '80mm',
        'printerTarget' => 'SIMULATED_KITCHEN_1',
        'deliverySelectionMode' => 'BALANCED',
        'autoAssignDeliveryOnReady' => false,
        'footerNote' => 'Demo storefront — edit real business contact details, address, and hours in Admin → Restaurant Settings.',
        'privacyPolicy' => 'Caption Cook respects your privacy. Update this policy in Admin → Settings before launch.',
        'termsConditions' => 'Orders are subject to availability, delivery serviceability, and applicable taxes.',
        'cancellationPolicy' => 'Orders may be cancelled before preparation begins. Update exact refund terms in Admin Settings.',
        'deliveryPolicy' => 'Serving configured areas across Warangal, Hanamkonda, and Kazipet.',
    ];
    $rows = cc_db()->query('SELECT `key`, `value` FROM `Setting`')->fetchAll();
    foreach ($rows as $r) {
        $k = $r['key'];
        $v = $r['value'];
        if (in_array($k, ['gstPct', 'packagingFee', 'defaultMinOrderValue'], true)) {
            $defaults[$k] = (float) $v;
        } elseif (in_array($k, ['deliveryPaused', 'autoPrintKot', 'autoAssignDeliveryOnReady'], true)) {
            $defaults[$k] = ($v === 'true' || $v === '1');
        } else {
            $defaults[$k] = $v;
        }
    }
    return $defaults;
}

function cc_hydrate_menu_items(array $items): array {
    if (!$items) return [];
    $pdo = cc_db();
    $ids = array_column($items, 'id');
    $ph = implode(',', array_fill(0, count($ids), '?'));

    $varsStmt = $pdo->prepare("SELECT * FROM `FoodVariation` WHERE `menuItemId` IN ($ph) ORDER BY `sortOrder` ASC");
    $varsStmt->execute($ids);
    $varsByItem = [];
    foreach ($varsStmt->fetchAll() as $v) {
        $v['price'] = (float) $v['price'];
        $v['discountedPrice'] = $v['discountedPrice'] !== null ? (float) $v['discountedPrice'] : null;
        $v['isDefault'] = (bool) $v['isDefault'];
        $v['isAvailable'] = (bool) $v['isAvailable'];
        $varsByItem[$v['menuItemId']][] = $v;
    }

    $addonsStmt = $pdo->prepare("
        SELECT mia.menuItemId, a.*
        FROM `MenuItemAddon` mia
        INNER JOIN `Addon` a ON a.id = mia.addonId
        WHERE mia.menuItemId IN ($ph)
    ");
    $addonsStmt->execute($ids);
    $addonsByItem = [];
    foreach ($addonsStmt->fetchAll() as $a) {
        $mId = $a['menuItemId'];
        unset($a['menuItemId']);
        $a['price'] = (float) $a['price'];
        $a['isVeg'] = (bool) $a['isVeg'];
        $a['isAvailable'] = (bool) $a['isAvailable'];
        $addonsByItem[$mId][] = ['addon' => $a];
    }

    $out = [];
    foreach ($items as $it) {
        $it['isVeg'] = (bool) $it['isVeg'];
        $it['isAvailable'] = (bool) $it['isAvailable'];
        $it['isBestseller'] = (bool) $it['isBestseller'];
        $it['isChefSpecial'] = (bool) $it['isChefSpecial'];
        $it['isTrending'] = (bool) $it['isTrending'];
        $it['isFeatured'] = (bool) $it['isFeatured'];
        $it['regularPrice'] = (float) $it['regularPrice'];
        $it['discountedPrice'] = $it['discountedPrice'] !== null ? (float) $it['discountedPrice'] : null;
        $it['rating'] = (float) $it['rating'];
        $it['prepTimeMinutes'] = (int) $it['prepTimeMinutes'];
        $it['stockCount'] = $it['stockCount'] !== null ? (int) $it['stockCount'] : null;
        if (isset($it['categoryName'])) {
            $it['category'] = ['id' => $it['categoryId'], 'name' => $it['categoryName'], 'slug' => $it['categorySlug'] ?? ''];
        }
        $it['variations'] = $varsByItem[$it['id']] ?? [];
        $it['addonLinks'] = $addonsByItem[$it['id']] ?? [];
        $out[] = $it;
    }
    return $out;
}
