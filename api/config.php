<?php
// Caption Cook — PHP Configuration Loader (PHP 8.0+ compatible)
date_default_timezone_set('Asia/Kolkata');

$localEnv = [];
// Priority 1: api/.env.local.php (NEVER overwritten by Hostinger Git Redeploy!)
// Priority 2: api/.env.php (fallback placeholder/edited file)
foreach ([__DIR__ . '/.env.local.php', __DIR__ . '/.env.php'] as $envFile) {
    if (is_file($envFile)) {
        $loaded = require $envFile;
        if (is_array($loaded)) {
            // Skip placeholder template if real values aren't filled
            if (($loaded['DB_USER'] ?? '') === 'YOUR_DB_USER' && is_file(__DIR__ . '/.env.local.php')) {
                continue;
            }
            $localEnv = $loaded;
            break;
        }
    }
}

function cc_env(string $key, $default = null) {
    global $localEnv;
    if (array_key_exists($key, $localEnv)) {
        return $localEnv[$key];
    }
    $val = getenv($key);
    if ($val !== false) {
        if ($val === 'true') return true;
        if ($val === 'false') return false;
        return $val;
    }
    return $default;
}

define('CC_DB_HOST', (string) cc_env('DB_HOST', '127.0.0.1'));
define('CC_DB_PORT', (string) cc_env('DB_PORT', '3306'));
define('CC_DB_NAME', (string) cc_env('DB_NAME', 'captioncook'));
define('CC_DB_USER', (string) cc_env('DB_USER', 'root'));
define('CC_DB_PASS', (string) cc_env('DB_PASS', ''));
define('CC_SESSION_SECRET', (string) cc_env('SESSION_SECRET', 'cc-local-dev-secret-change-in-prod'));
define('CC_DEMO_MODE', (bool) cc_env('DEMO_MODE', true));
define('CC_ALLOW_DEMO_LOGIN', (bool) cc_env('ALLOW_DEMO_LOGIN', true));
define('CC_PAYMENT_MODE', (string) cc_env('PAYMENT_MODE', 'demo'));
define('CC_DELIVERY_MODE', (string) cc_env('DELIVERY_MODE', 'demo'));
define('CC_NOTIFICATION_MODE', (string) cc_env('NOTIFICATION_MODE', 'demo'));
define('CC_PRINT_MODE', (string) cc_env('PRINT_MODE', 'demo'));
define('CC_SESSION_COOKIE', 'cc_session');
