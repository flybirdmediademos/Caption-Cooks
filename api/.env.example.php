<?php
// Copy this file to api/.env.php on Hostinger (NEVER commit api/.env.php to Git!)
return [
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'YOUR_HOSTINGER_DB_NAME',
    'DB_USER' => 'YOUR_HOSTINGER_DB_USER',
    'DB_PASS' => 'YOUR_HOSTINGER_DB_PASSWORD',
    'SESSION_SECRET' => 'replace-with-long-random-64-char-secret-key',
    'APP_URL' => 'https://captioncook.flybirdmedia.online',
    'DEMO_MODE' => true,         // Set false before real public launch!
    'ALLOW_DEMO_LOGIN' => true,  // Set false before real public launch!
    'PAYMENT_MODE' => 'demo',    // demo | live
    'DELIVERY_MODE' => 'demo',   // demo | live
    'NOTIFICATION_MODE' => 'demo', // demo | live
    'PRINT_MODE' => 'demo',      // demo | bridge | network
];
